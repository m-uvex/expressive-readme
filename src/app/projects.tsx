import { AnimatePresence, motion, Reorder, useDragControls } from "motion/react";
import { useEffect, useState } from "react";
import { addedRepo, fmt, githubKey, projectList, projectView, PROJECTS_MOST, type Data, type ProjectsData, type Repo } from "../render";
import { fetchLinked, keepLinked, LoadError, ownerRepos } from "./data";
import type { Dict } from "./i18n";
import { bouncy, Button, Field, Glyph, IconButton, IconSelect, Section, Segmented, ShapePicker, spring, Switch } from "./ui";

// Git URL → https page URL and repo name. Accepts https, ssh and scp-style (git@host:owner/repo).
function parseRepoUrl(raw: string): { url: string; name: string } | null {
  let s = raw.trim();
  if (!s) return null;
  // Two names with a slash between them are a GitHub repository.
  if (/^@?[a-z0-9][a-z0-9-]*\/[\w.-]+$/i.test(s)) s = `https://github.com/${s.replace(/^@/, "")}`;
  const scp = /^[\w.-]+@([\w.-]+):(.+)$/.exec(s);
  if (scp) s = `https://${scp[1]}/${scp[2]}`;
  else if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(s)) s = `https://${s}`;
  let u: URL;
  try {
    u = new URL(s);
  } catch {
    return null;
  }
  if (!["http:", "https:", "ssh:", "git:", "git+ssh:"].includes(u.protocol)) return null;
  let path = u.pathname.replace(/\/+$/, "").replace(/\.git$/, "");
  // A page inside a GitHub repository stands for the repository.
  if (/^(www\.)?github\.com$/i.test(u.hostname)) path = path.split("/").slice(0, 3).join("/").replace(/\.git$/, "");
  const name = path.split("/").filter(Boolean).pop();
  if (!name || !u.hostname.includes(".")) return null;
  const plain = u.protocol === "http:";
  return { url: `${plain ? "http:" : "https:"}//${plain || u.protocol === "https:" ? u.host : u.hostname}${path}`, name };
}

// The account in "name/" or "name/part of a repository", with or without the GitHub address before it.
const OWNER = /^(?:(?:https?:\/\/)?(?:www\.)?github\.com\/|git@github\.com:|@)?([a-z0-9][a-z0-9-]{0,38})\/([^/\s]*)$/i;

type Found = { owner: string; list: Repo[]; state: "wait" | "ok" | "missing" | "limit" | "failed" };

// The public repositories of the account being typed, asked for once the typing pauses.
function useOwner(owner: string): Found {
  const [found, setFound] = useState<Found>({ owner: "", list: [], state: "wait" });
  useEffect(() => {
    if (!owner) return;
    let live = true;
    const id = setTimeout(() => {
      ownerRepos(owner)
        .then((list) => live && setFound({ owner, list, state: "ok" }))
        .catch((e) => live && setFound({ owner, list: [], state: e instanceof LoadError && e.message === "notFound" ? "missing" : e instanceof LoadError && e.message === "limit" ? "limit" : "failed" }));
    }, 350);
    return () => {
      live = false;
      clearTimeout(id);
    };
  }, [owner]);
  return found.owner === owner ? found : { owner, list: [], state: "wait" };
}

// GitHub lists the hundred repositories an account changed last. Of a larger account, one that is not among
// them is asked for by its full name.
function useExact(key: string): Repo | null {
  const [found, setFound] = useState<{ key: string; repo: Repo | null }>({ key: "", repo: null });
  useEffect(() => {
    if (!key) return;
    let live = true;
    const id = setTimeout(() => fetchLinked([key]).then((x) => live && setFound({ key, repo: x[key] ?? null })).catch(() => {}), 600);
    return () => {
      live = false;
      clearTimeout(id);
    };
  }, [key]);
  return found.key === key ? found.repo : null;
}

const same = (a: string, b: string) => (githubKey(a) ?? a) === (githubKey(b) ?? b);

type Up = (v: Partial<ProjectsData>) => void;
const COUNTS = [2, 3, 4, 6, 8, 10, 12];

// Which projects a card shows. The list on top is the card as it stands; below it every repository can be
// searched and ticked. Any change by hand turns an automatic list into a picked one.
export function ProjectsEditor({ data: s, d, up, t }: { data: ProjectsData; d: Data; up: Up; t: Dict }) {
  const [open, setOpen] = useState<string | null>(null);
  const [q, setQ] = useState("");
  const list = projectList(s, d);
  const names = list.map((r) => r.name);
  // Names GitHub did not send this time stay in the setup, after the ones on screen.
  const pick = (next: string[], more: Partial<ProjectsData> = {}) =>
    up({ source: "manual", repos: [...next, ...(s.source === "manual" ? s.repos.filter((n) => !names.includes(n) && !next.includes(n)) : [])], ...more });
  const full = list.length >= PROJECTS_MOST;
  const custom = s.custom.map((r) => addedRepo(r, d));
  const pool = [...custom, ...d.all.filter((r) => !custom.some((x) => x.name === r.name)).sort((a, b) => b.stars - a.stars)];
  const query = q.trim().toLowerCase();
  const found = query ? pool.filter((r) => [r.name, r.text, r.language ?? "", ...r.topics].some((x) => x.toLowerCase().includes(query))) : pool;
  const address = /[/:]/.test(query) ? parseRepoUrl(q) : null;
  const [, owner = "", part = ""] = OWNER.exec(q.trim()) ?? [];
  const account = useOwner(owner.toLowerCase());
  const wanted = `${owner}/${part}`.toLowerCase();
  const exact = useExact(part && account.state === "ok" && account.list.length >= 100 && !account.list.some((r) => githubKey(r.url) === wanted) ? wanted : "");
  const theirs = owner ? [...(exact ? [exact] : []), ...account.list].filter((r) => [r.name, r.text].some((x) => x.toLowerCase().includes(part.toLowerCase()))) : [];
  const known = !!address && (owner ? theirs : pool).some((r) => same(r.url, address.url));
  // Once GitHub has listed an account, a name it does not have is only half typed.
  const offered = address && !known && (!owner || account.state === "limit" || account.state === "failed") ? address : null;
  const chosen = (url: string) => pool.find((r) => same(r.url, url) && names.includes(r.name));
  const toggle = (name: string) => {
    if (names.includes(name)) pick(names.filter((n) => n !== name));
    else if (!full) pick([...names, name]);
  };
  // Adds the repository behind an address, or takes it off the card again.
  const add = (r: { name: string; url: string }) => {
    const have = pool.find((x) => same(x.url, r.url));
    if (have) return toggle(have.name);
    if (full) return;
    // The name is what tells the projects of a card apart, so a second one of the same name brings its owner.
    const name = pool.some((x) => x.name === r.name) ? new URL(r.url).pathname.slice(1) : r.name;
    pick([...names, name], { custom: [...s.custom, { name, url: r.url, text: "", language: "" }] });
  };
  const addTheirs = (r: Repo) => {
    keepLinked(r);
    add(r);
  };
  const addAddress = () => {
    const hit = theirs.find((r) => address && same(r.url, address.url));
    if (!address || chosen(address.url) || (!hit && !offered)) return;
    if (hit) addTheirs(hit);
    else add(address);
    setQ("");
  };
  const forget = (name: string) => {
    const { [name]: _gone, ...overrides } = s.overrides;
    pick(names.filter((n) => n !== name), { custom: s.custom.filter((r) => r.name !== name), overrides });
  };
  return (
    <>
      <Section title={t.source}>
        <Segmented value={s.source} onChange={(source) => (source === "manual" ? pick(names) : up({ source }))} options={[["pinned", t.projectsTop], ["recent", t.projectsRecent], ["manual", t.projectsPicked]]} />
        {s.source !== "manual" && (
          <>
            <div className="field">
              <span className="field-label">{t.projectsCount}</span>
              <div className="chips-wrap counts">
                {COUNTS.map((n) => (
                  <button key={n} type="button" className={`filter-chip${(s.count || 6) === n ? " on" : ""}`} aria-pressed={(s.count || 6) === n} onClick={() => up({ count: n })}>{n}</button>
                ))}
              </div>
            </div>
            <Switch label={t.projectsForks} value={!!s.forks} onChange={(forks) => up({ forks })} />
          </>
        )}
        <p className="note">{s.source === "pinned" ? t.projectsTopNote : s.source === "recent" ? t.projectsRecentNote : t.projectsPickedNote}</p>
      </Section>
      <Section title={`${t.projectsShown} (${list.length})`}>
        {list.length ? (
          <Reorder.Group axis="y" as="div" className="rows" values={names} onReorder={(next: string[]) => pick(next)}>
            {list.map((r, n) => (
              <ProjectRow key={r.name} repo={r} index={n} s={s} t={t} open={open === r.name} up={up}
                onOpen={() => setOpen(open === r.name ? null : r.name)}
                onRemove={() => toggle(r.name)}
              />
            ))}
          </Reorder.Group>
        ) : (
          <p className="note">{t.projectsNone}</p>
        )}
      </Section>
      <Section title={t.projectsAdd}>
        <label className="search">
          <Glyph name="search" size={20} />
          <input value={q} placeholder={t.projectsSearch} spellCheck={false} autoCapitalize="off" aria-label={t.projectsSearch} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => e.key === "Enter" && addAddress()} />
          {q && <button type="button" aria-label={t.close} onClick={() => setQ("")}><Glyph name="close" size={18} /></button>}
        </label>
        {offered && (
          <button type="button" className="pool-row" disabled={full} onClick={addAddress}>
            <span className="pool-mark"><Glyph name="add" size={18} /></span>
            <span className="pool-text"><b>{offered.name}</b><span>{offered.url}</span></span>
          </button>
        )}
        {owner && <p className="note" role="status">{account.state === "ok" ? (theirs.length ? t.ownerRepos : t.ownerNone).replace("{name}", owner) : (account.state === "wait" ? t.ownerWait : account.state === "missing" ? t.ownerMissing : account.state === "limit" ? t.ownerLimit : t.ownerFailed).replace("{name}", owner)}</p>}
        {theirs.length > 0 && (
          <div className="pool" role="group" aria-label={t.ownerRepos.replace("{name}", owner)}>
            {theirs.map((r) => {
              const on = !!chosen(r.url);
              return <PoolRow key={r.url} repo={r} on={on} disabled={!on && full} onClick={() => addTheirs(r)} t={t} />;
            })}
          </div>
        )}
        {!owner && found.length > 0 && (
          <div className="pool" role="group" aria-label={t.projectsAdd}>
            {found.map((r) => {
              const on = names.includes(r.name);
              return (
                <div key={r.name} className="pool-item">
                  <PoolRow repo={r} on={on} disabled={!on && full} onClick={() => toggle(r.name)} t={t} />
                  {s.custom.some((x) => x.name === r.name) && <IconButton icon="delete" title={t.customRemove} onClick={() => forget(r.name)} />}
                </div>
              );
            })}
          </div>
        )}
        {!owner && !found.length && !address && <p className="note">{query ? t.noIcons : t.noRepos}</p>}
        {full && <p className="note">{t.projectsFull.replace("{n}", String(PROJECTS_MOST))}</p>}
        <p className="note">{t.customNote}</p>
      </Section>
      <Section title={t.secOptions}>
        <Switch label={t.projectsTopics} value={!!s.topics} onChange={(topics) => up({ topics })} />
        <Field label={t.emptyText} value={s.empty} onChange={(empty) => up({ empty })} />
        <Field label={t.forkLabel} value={s.fork} onChange={(fork) => up({ fork })} />
      </Section>
    </>
  );
}

function PoolRow({ repo: r, on, disabled, onClick, t }: { repo: Repo; on: boolean; disabled: boolean; onClick: () => void; t: Dict }) {
  return (
    <button type="button" role="checkbox" aria-checked={on} className={`pool-row${on ? " on" : ""}`} disabled={disabled} onClick={onClick}>
      <span className="pool-mark"><Glyph name={on ? "check" : "add"} size={18} /></span>
      <span className="pool-text">
        <b>{r.name}</b>
        {r.text && <span>{r.text}</span>}
        <Facts repo={r} t={t} />
      </span>
    </button>
  );
}

function Facts({ repo: r, t }: { repo: Repo; t: Dict }) {
  if (!r.language && r.external && !r.fork) return null;
  return (
    <span className="pool-facts">
      {r.language && <span>{r.language}</span>}
      {!r.external && <span><Glyph name="star" size={14} />{fmt(r.stars)}</span>}
      {r.fork && <span>{t.projectsFork}</span>}
    </span>
  );
}

function ProjectRow({ repo: r, index, s, t, open, up, onOpen, onRemove }: { repo: Repo; index: number; s: ProjectsData; t: Dict; open: boolean; up: Up; onOpen: () => void; onRemove: () => void }) {
  const controls = useDragControls();
  const o = s.overrides[r.name] ?? {};
  const setO = (x: Partial<typeof o>) => up({ overrides: { ...s.overrides, [r.name]: { ...o, ...x } } });
  const own = s.custom.find((x) => x.name === r.name);
  return (
    <Reorder.Item value={r.name} as="div" className={`form-row${open ? " open" : ""}`} dragListener={false} dragControls={controls} transition={spring} whileDrag={{ scale: 1.02, zIndex: 5 }}>
      <div className="form-row-head">
        <span className="grip" onPointerDown={(e) => controls.start(e)} title={t.move}><Glyph name="drag_indicator" size={18} /></span>
        <button type="button" className="part-name" aria-expanded={open} onClick={onOpen}>
          <Glyph name={projectView(s, r, index).icon} size={20} />
          <span className="project-name"><b>{projectView(s, r, index).title}</b><Facts repo={r} t={t} /></span>
        </button>
        <motion.span className="form-row-more" animate={{ rotate: open ? 180 : 0 }} transition={bouncy}>
          <IconButton icon="keyboard_arrow_down" title={t.more} onClick={onOpen} />
        </motion.span>
        <IconButton icon="close" title={t.remove} onClick={onRemove} />
      </div>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div className="form-row-body" initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={spring}>
            <Field label={t.projectName} value={o.title ?? ""} placeholder={r.name} onChange={(title) => setO({ title: title || undefined })} />
            <Field label={t.description} value={o.text ?? ""} placeholder={r.text || s.empty} onChange={(text) => setO({ text: text || undefined })} multiline />
            {own && <Field label={t.customLang} value={own.language} placeholder={r.language ?? t.customLangPlaceholder} onChange={(language) => up({ custom: s.custom.map((x) => (x.name === r.name ? { ...x, language } : x)) })} />}
            <div className="inline">
              <span className="field-label">{t.icon}</span>
              <IconSelect value={o.icon || projectView(s, r, index).icon} onChange={(icon) => setO({ icon })} t={t} />
              {o.icon && <Button kind="text" onClick={() => setO({ icon: undefined })}>{t.auto}</Button>}
            </div>
            <ShapePicker value={o.shape} onChange={(shape) => setO({ shape })} allowAuto autoLabel={t.auto} />
          </motion.div>
        )}
      </AnimatePresence>
    </Reorder.Item>
  );
}
