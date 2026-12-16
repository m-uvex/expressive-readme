import { AnimatePresence, motion, Reorder, useDragControls } from "motion/react";
import { useState, type ReactNode } from "react";
import { projectList, projectView } from "../render/blocks";
import type { Align, Config, Data, Divider, DividerShape, Repo, SchemeName } from "../render";
import { TILE_KINDS, TILE_META, type InfoCard, type Shot, type Tile, type TileKind } from "../render";
import type { Dict } from "./i18n";
import { activePreset, applyPreset, presetsFor } from "./presets";
import { bouncy, Button, Field, FieldList, Glyph, IconButton, IconSelect, ItemList, Section, Segmented, ShapePicker, spring, Switch, useKeys } from "./ui";

export type SheetId = "hero" | "about" | "stack" | "projects" | "stats" | "streak" | "socials" | "buttons" | "overview" | "contrib" | "heatmap" | "repostats" | "features" | "screenshots" | "install" | "build" | "usage" | "shortcuts" | "architecture" | "languages" | "contributing" | "license" | "style" | `divider-${string}`;

interface Props {
  c: Config;
  set: (fn: (c: Config) => Config) => void;
  t: Dict;
  d: Data;
}

// An uploaded picture is cropped to a square and shrunk, so it stays small inside the saved setup.
async function toAvatar(file: File): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const side = Math.min(img.naturalWidth, img.naturalHeight) || 256;
    const size = Math.min(256, side);
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = size;
    canvas.getContext("2d")!.drawImage(img, (img.naturalWidth - side) / 2, (img.naturalHeight - side) / 2, side, side, 0, 0, size, size);
    return canvas.toDataURL(file.type === "image/jpeg" ? "image/jpeg" : "image/png", 0.86);
  } finally {
    URL.revokeObjectURL(url);
  }
}

// The picture, its mask and the shape behind it are chosen one by one.
function AvatarSection({ c, up, t }: { c: Config; up: (v: Partial<Config["hero"]>) => void; t: Dict }) {
  const h = c.hero;
  const source = h.avatarSource ?? "github";
  const motion = h.avatarMotion ?? "halo";
  return (
    <>
      <Section title={t.avatarSource}>
        <Segmented value={source} onChange={(avatarSource) => up({ avatarSource })} options={[["github", t.srcGithub], ["icon", t.srcIcon], ["upload", t.srcUpload]]} />
        {source === "icon" && (
          <div className="inline">
            <span className="field-label">{t.pictureIcon}</span>
            <IconSelect value={h.avatarIcon || "person"} onChange={(avatarIcon) => up({ avatarIcon })} t={t} />
          </div>
        )}
        {source === "upload" && (
          <>
            <label className="from-avatar file">
              <Glyph name="add_photo_alternate" size={22} />
              {h.avatarImage ? t.replacePicture : t.uploadPicture}
              <input type="file" accept="image/*" onChange={(e) => { const f = e.target.files?.[0]; if (f) toAvatar(f).then((avatarImage) => up({ avatarImage })).catch(() => {}); e.target.value = ""; }} />
            </label>
            {h.avatarImage && <Button kind="text" icon="delete" onClick={() => up({ avatarImage: undefined })}>{t.removePicture}</Button>}
          </>
        )}
      </Section>
      <Section title={t.avatarShape}>
        <ShapePicker value={h.avatarShape} onChange={(s) => up({ avatarShape: s ?? "cookie12" })} />
      </Section>
      <Section title={t.avatarMotion}>
        <Chips value={motion} onChange={(avatarMotion) => up({ avatarMotion })} options={[["halo", t.motionHalo], ["spin", t.motionSpin], ["both", t.motionBoth], ["same", t.motionSame], ["none", t.motionNone]]} />
      </Section>
      {(motion === "halo" || motion === "both" || motion === "same") && (
        <Section title={t.haloShape}>
          <ShapePicker value={h.haloShape} onChange={(haloShape) => up({ haloShape })} allowAuto autoLabel={t.sameAsPicture} />
        </Section>
      )}
    </>
  );
}

// Hero
function Hero({ c, set, t }: Props) {
  const h = c.hero;
  const up = (v: Partial<Config["hero"]>) => set((c) => ({ ...c, hero: { ...c.hero, ...v } }));
  return (
    <>
      <Section title={t.secText}>
        <Field label={t.greeting} value={h.greeting} onChange={(greeting) => up({ greeting })} maxLength={40} />
        <Field label={t.name} value={h.name} placeholder={(c.mode === "repo" ? c.repoName : c.login) || t.namePlaceholder} onChange={(name) => up({ name })} maxLength={32} />
        <Field label={t.subtitle} value={h.subtitle} onChange={(subtitle) => up({ subtitle })} multiline maxLength={140} />
        <Switch label={t.typing} value={h.typing} onChange={(typing) => up({ typing })} />
      </Section>
      <AvatarSection c={c} up={up} t={t} />
      <Section title={t.chips}>
        <ItemList items={h.chips} onChange={(chips) => up({ chips })} t={t} max={4} fresh={{ icon: "star", label: "New" }} />
      </Section>
    </>
  );
}

// About
function Groups({ id, c, set, t }: Props & { id: "about" | "features" }) {
  const groups = c[id].groups;
  const up = (v: Partial<Config["about"]>) => set((c) => ({ ...c, [id]: { ...c[id], ...v, ...(id === "about" ? { items: undefined } : {}) } }));
  const upGroup = (i: number, v: Partial<Config["about"]["groups"][number]>) => up({ groups: groups.map((g, j) => (j === i ? { ...g, ...v } : g)) });
  return (
    <>
      <Section title={t.secText}>
        <Field label={t.title} value={c[id].title} onChange={(title) => up({ title })} maxLength={40} />
      </Section>
      <AnimatePresence initial={false}>
        {groups.map((g, i) => (
          <motion.div key={i} className="group-card" layout initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, scale: 0.95 }} transition={spring}>
            <div className="group-head">
              <Field value={g.title} placeholder={t.categoryPlaceholder} onChange={(title) => upGroup(i, { title })} maxLength={24} />
              <IconButton icon="delete" title={t.remove} onClick={() => up({ groups: groups.filter((_, j) => j !== i) })} />
            </div>
            <ItemList items={g.items} onChange={(items) => upGroup(i, { items })} t={t} max={8} fresh={{ icon: "favorite", label: "" }} />
          </motion.div>
        ))}
      </AnimatePresence>
      {groups.length < 5 && (
        <Button kind="outlined" icon="add" onClick={() => up({ groups: [...groups, { title: "", items: [] }] })}>
          {t.addCategory}
        </Button>
      )}
    </>
  );
}

// Stack
function Stack({ c, set, t }: Props) {
  const groups = c.stack.groups;
  const up = (v: Partial<Config["stack"]>) => set((c) => ({ ...c, stack: { ...c.stack, ...v } }));
  const upGroup = (i: number, v: Partial<Config["stack"]["groups"][number]>) => up({ groups: groups.map((g, j) => (j === i ? { ...g, ...v } : g)) });
  return (
    <>
      <Section title={t.secText}>
        <Field label={t.title} value={c.stack.title} onChange={(title) => up({ title })} maxLength={40} />
      </Section>
      <AnimatePresence initial={false}>
        {groups.map((g, i) => (
          <motion.div key={i} className="group-card" layout initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, scale: 0.95 }} transition={spring}>
            <div className="group-head">
              <Field value={g.title} placeholder={t.groupTitle} onChange={(title) => upGroup(i, { title })} maxLength={24} />
              <IconButton icon="delete" title={t.remove} onClick={() => up({ groups: groups.filter((_, j) => j !== i) })} />
            </div>
            <ItemList items={g.items} onChange={(items) => upGroup(i, { items })} t={t} max={14} prefer="brands" fresh={{ icon: "brand:github", label: "" }} />
          </motion.div>
        ))}
      </AnimatePresence>
      {groups.length < 5 && (
        <Button kind="outlined" icon="add" onClick={() => up({ groups: [...groups, { title: "", items: [] }] })}>
          {t.addGroup}
        </Button>
      )}
    </>
  );
}

// Git URL → https page URL and repo name. Accepts https, ssh and scp-style (git@host:owner/repo).
export function parseRepoUrl(raw: string): { url: string; name: string } | null {
  let s = raw.trim();
  if (!s) return null;
  const scp = /^[\w.-]+@([\w.-]+):(.+)$/.exec(s);
  if (scp) s = `https://${scp[1]}/${scp[2]}`;
  else if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(s)) s = `https://${s}`;
  let u: URL;
  try {
    u = new URL(s);
  } catch {
    return null;
  }
  const proto = ["http:", "https:", "ssh:", "git:", "git+ssh:"].includes(u.protocol) ? u.protocol : "";
  if (!proto) return null;
  const path = u.pathname.replace(/\/+$/, "").replace(/\.git$/, "");
  const name = path.split("/").filter(Boolean).pop();
  if (!name || !u.hostname) return null;
  const scheme = proto === "http:" ? "http:" : "https:";
  const host = scheme === "https:" && proto !== "http:" ? u.hostname : u.host; // ssh ports do not carry over to web
  return { url: `${scheme}//${host}${path}`, name };
}

function Projects({ c, set, t, d }: Props) {
  const pr = c.projects;
  const up = (v: Partial<Config["projects"]>) => set((c) => ({ ...c, projects: { ...c.projects, ...v } }));
  const [open, setOpen] = useState<string | null>(null);
  const [url, setUrl] = useState("");
  const [bad, setBad] = useState("");
  const list = projectList(c, d);
  const custom = pr.custom ?? [];
  const pool = [...d.all.map((r) => r.name), ...custom.map((r) => r.name)];
  const toggle = (name: string) => {
    const has = pr.repos.includes(name);
    if (!has && pr.repos.length >= 6) return;
    up({ repos: has ? pr.repos.filter((r) => r !== name) : [...pr.repos, name] });
  };
  const addCustom = () => {
    const parsed = parseRepoUrl(url);
    if (!parsed) return setBad(t.customBad);
    if (pool.includes(parsed.name)) return setBad(t.customExists);
    setBad("");
    setUrl("");
    const base = pr.source === "manual" ? pr.repos : list.map((r) => r.name);
    up({
      source: "manual",
      custom: [...custom, { name: parsed.name, url: parsed.url, text: "", language: "" }],
      repos: base.length < 6 ? [...base, parsed.name] : base,
    });
  };
  const removeCustom = (name: string) => {
    const { [name]: _gone, ...overrides } = pr.overrides;
    up({ custom: custom.filter((r) => r.name !== name), repos: pr.repos.filter((r) => r !== name), overrides });
  };
  return (
    <>
      <Section title={t.source}>
        <Segmented
          value={pr.source}
          onChange={(source) => up({ source, repos: source === "manual" && !pr.repos.length ? d.pins.map((r) => r.name) : pr.repos })}
          options={[["pinned", t.pinned], ["manual", t.manual]]}
        />
        {pr.source === "pinned" && <p className="note">{t.pinnedNote}</p>}
      </Section>
      {pr.source === "manual" && (
        <Section title={t.pickRepos}>
          {pool.length ? (
            <div className="chips-wrap">
              {pool.map((name) => {
                const n = pr.repos.indexOf(name);
                return (
                  <motion.button key={name} type="button" layout className={`filter-chip${n >= 0 ? " on" : ""}`} onClick={() => toggle(name)} whileTap={{ scale: 0.92 }} transition={bouncy}>
                    {n >= 0 && <span className="chip-num">{n + 1}</span>}
                    {name}
                  </motion.button>
                );
              })}
            </div>
          ) : (
            <p className="note">{t.noRepos}</p>
          )}
        </Section>
      )}
      <Section title={t.blocks.projects}>
        <p className="note">{t.reorderNote}</p>
        <Reorder.Group
          axis="y"
          as="div"
          className="repo-list"
          values={list.map((r) => r.name)}
          onReorder={(repos: string[]) => up({ source: "manual", repos })}
        >
          {list.map((r, i) => (
            <RepoRow key={r.name} repo={r} index={i} c={c} t={t} open={open === r.name} onToggle={() => setOpen(open === r.name ? null : r.name)} up={up} onRemoveCustom={() => removeCustom(r.name)} />
          ))}
        </Reorder.Group>
      </Section>
      <Section title={t.customTitle}>
        <div className="inline">
          <input
            className="row-input"
            value={url}
            placeholder={t.customPlaceholder}
            onChange={(e) => {
              setUrl(e.target.value);
              setBad("");
            }}
            onKeyDown={(e) => e.key === "Enter" && addCustom()}
            spellCheck={false}
            autoCapitalize="off"
            aria-label={t.customUrl}
          />
          <Button kind="tonal" icon="add" onClick={addCustom} disabled={!url.trim()}>{t.add}</Button>
        </div>
        {bad && <p className="note" style={{ color: "var(--error)" }}>{bad}</p>}
        <p className="note">{t.customNote}</p>
      </Section>
      <Section title={t.secText}>
        <Field label={t.emptyText} value={pr.empty} onChange={(empty) => up({ empty })} maxLength={60} />
        <Field label={t.forkLabel} value={pr.fork} onChange={(fork) => up({ fork })} maxLength={12} />
      </Section>
    </>
  );
}

function RepoRow({ repo: r, index, c, t, open, onToggle, up, onRemoveCustom }: { repo: Repo; index: number; c: Config; t: Dict; open: boolean; onToggle: () => void; up: (v: Partial<Config["projects"]>) => void; onRemoveCustom: () => void }) {
  const controls = useDragControls();
  const pr = c.projects;
  const o = pr.overrides[r.name] ?? {};
  const v = projectView(c, r, index);
  const setO = (x: Partial<typeof o>) => up({ overrides: { ...pr.overrides, [r.name]: { ...o, ...x } } });
  const cust = (pr.custom ?? []).find((x) => x.name === r.name);
  const setC = (x: Partial<NonNullable<typeof cust>>) => up({ custom: (pr.custom ?? []).map((y) => (y.name === r.name ? { ...y, ...x } : y)) });
  return (
    <Reorder.Item value={r.name} as="div" className={`repo${open ? " open" : ""}`} dragListener={false} dragControls={controls} transition={spring} whileDrag={{ scale: 1.03, zIndex: 5 }}>
      <div className="repo-head">
        <span className="grip" onPointerDown={(e) => controls.start(e)} title={t.move}>
          <Glyph name="drag_indicator" size={20} />
        </span>
        <button type="button" className="repo-open" onClick={onToggle}>
          <span className="repo-icon"><Glyph name={v.icon} size={20} /></span>
          <span className="repo-name">{r.name}</span>
          <motion.span animate={{ rotate: open ? 180 : 0 }} transition={bouncy} className="repo-chev">
            <Glyph name="keyboard_arrow_down" size={22} />
          </motion.span>
        </button>
      </div>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div className="repo-body" initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={spring}>
            <Field label={t.description} value={o.text ?? ""} placeholder={r.text || c.projects.empty} onChange={(text) => setO({ text })} multiline maxLength={120} />
            {cust && <Field label={t.customLang} value={cust.language} placeholder={t.customLangPlaceholder} onChange={(language) => setC({ language })} maxLength={24} />}
            <div className="inline">
              <span className="field-label">{t.icon}</span>
              <IconSelect value={o.icon} onChange={(icon) => setO({ icon })} t={t} />
              {o.icon && <Button kind="text" onClick={() => setO({ icon: undefined })}>{t.auto}</Button>}
            </div>
            <span className="field-label">{t.shape}</span>
            <ShapePicker value={o.shape} onChange={(shape) => setO({ shape })} allowAuto autoLabel={t.auto} />
            {cust && <Button kind="text" icon="delete" onClick={onRemoveCustom}>{t.customRemove}</Button>}
          </motion.div>
        )}
      </AnimatePresence>
    </Reorder.Item>
  );
}

// Stat tiles: each one picks what it shows, a label and an icon. Tiles can be added, removed and reordered.
const PROFILE_KINDS: TileKind[] = ["stars", "contributions", "repos", "followers", "streak", "longest", "custom"];
const REPO_KINDS: TileKind[] = ["stars", "forks", "issues", "release", "watchers", "license", "language", "size", "updated", "custom"];

// A label that was never edited follows the kind, in whichever language it was written.
function relabel(old: Tile, kind: TileKind): string {
  const was = TILE_META[old.kind].label;
  const i = was.indexOf(old.label);
  return old.label === "" || i >= 0 ? TILE_META[kind].label[i < 0 ? 0 : i] : old.label;
}

function Chips<T extends string>({ value, options, onChange }: { value: T; options: [T, string][]; onChange: (v: T) => void }) {
  return (
    <div className="chips-wrap">
      {options.map(([v, label]) => (
        <motion.button key={v} type="button" layout className={`filter-chip${v === value ? " on" : ""}`} onClick={() => onChange(v)} whileTap={{ scale: 0.92 }} transition={bouncy}>
          {label}
        </motion.button>
      ))}
    </div>
  );
}

// A card in a reorderable list: a row with the grip, icon, name and buttons, and anything else below it.
function ListCard({ id, icon, name, onName, placeholder, maxLength, extra, onRemove, children, t }: {
  id: string; icon: ReactNode; name: string; onName: (v: string) => void; placeholder: string; maxLength: number;
  extra?: ReactNode; onRemove: () => void; children?: ReactNode; t: Dict;
}) {
  const controls = useDragControls();
  return (
    <Reorder.Item value={id} as="div" className="group-card" dragListener={false} dragControls={controls} initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.9 }} transition={spring} whileDrag={{ scale: 1.03, zIndex: 5 }}>
      <div className="row bare">
        <span className="grip" onPointerDown={(e) => controls.start(e)} title={t.move}>
          <Glyph name="drag_indicator" size={20} />
        </span>
        {icon}
        <input className="row-input" value={name} placeholder={placeholder} maxLength={maxLength} onChange={(e) => onName(e.target.value)} />
        {extra}
        <IconButton icon="close" title={t.remove} onClick={onRemove} />
      </div>
      {children}
    </Reorder.Item>
  );
}

function TileRow({ id, tile, kinds, onChange, onRemove, t }: { id: string; tile: Tile; kinds: TileKind[]; onChange: (v: Tile) => void; onRemove: () => void; t: Dict }) {
  const [open, setOpen] = useState(false);
  const pick = (kind: TileKind) => onChange({ ...tile, kind, label: relabel(tile, kind), icon: tile.icon && tile.icon !== TILE_META[tile.kind].icon ? tile.icon : undefined });
  return (
    <ListCard id={id} t={t} name={tile.label} placeholder={t.label} maxLength={28} onName={(label) => onChange({ ...tile, label })} onRemove={onRemove}
      icon={<IconSelect value={tile.icon || TILE_META[tile.kind].icon} onChange={(icon) => onChange({ ...tile, icon })} t={t} />}
      extra={
        <motion.span animate={{ rotate: open ? 180 : 0 }} transition={bouncy}>
          <IconButton icon="keyboard_arrow_down" title={t.kind} active={open} onClick={() => setOpen(!open)} />
        </motion.span>
      }
    >
      <AnimatePresence initial={false}>
        {open && (
          <motion.div className="card-body" initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={spring}>
            <span className="field-label">{t.kind}</span>
            <Chips value={tile.kind} onChange={pick} options={kinds.map((k) => [k, t.tileKinds[k]])} />
          </motion.div>
        )}
      </AnimatePresence>
      {tile.kind === "custom" && <Field label={t.value} value={tile.value ?? ""} placeholder={t.valuePlaceholder} maxLength={20} onChange={(value) => onChange({ ...tile, value })} />}
    </ListCard>
  );
}

function Tiles({ tiles, onChange, t, kinds, max = 8 }: { tiles: Tile[]; onChange: (v: Tile[]) => void; t: Dict; kinds: TileKind[]; max?: number }) {
  const keys = useKeys(tiles.length);
  const byKey = new Map(keys.current.map((k, i) => [k, tiles[i]]));
  const reorder = (next: string[]) => {
    keys.current = next;
    onChange(next.map((k) => byKey.get(k)!));
  };
  return (
    <Section title={t.tiles}>
      <div className="item-list">
        <Reorder.Group axis="y" values={keys.current} onReorder={reorder} as="div" className="rows">
          <AnimatePresence initial={false}>
            {keys.current.map((k, i) => (
              <TileRow key={k} id={k} tile={tiles[i]} kinds={kinds} t={t}
                onChange={(v) => onChange(tiles.map((x, j) => (j === i ? v : x)))}
                onRemove={() => { keys.current = keys.current.filter((x) => x !== k); onChange(tiles.filter((_, j) => j !== i)); }}
              />
            ))}
          </AnimatePresence>
        </Reorder.Group>
        {tiles.length < max && (
          <Button kind="tonal" icon="add" onClick={() => onChange([...tiles, { kind: kinds[0], label: TILE_META[kinds[0]].label[0] }])}>
            {t.addTile}
          </Button>
        )}
      </div>
    </Section>
  );
}

// Stats
function Stats({ c, set, t }: Props) {
  const s = c.stats;
  const up = (v: Partial<Config["stats"]>) => set((c) => ({ ...c, stats: { ...c.stats, ...v } }));
  return (
    <>
      <Section title={t.secText}>
        <Field label={t.title} value={s.title} onChange={(title) => up({ title })} maxLength={40} />
      </Section>
      <Tiles tiles={s.tiles} onChange={(tiles) => up({ tiles })} t={t} kinds={PROFILE_KINDS} max={6} />
      <Section title={t.secOptions}>
        <Switch label={t.showCalendar} value={s.showCalendar} onChange={(showCalendar) => up({ showCalendar })} />
        {s.showCalendar && <Field label={t.calendar} value={s.calendar} onChange={(calendar) => up({ calendar })} maxLength={30} />}
        {s.showCalendar && <Field label={t.weekdays} value={s.weekdays} onChange={(weekdays) => up({ weekdays })} maxLength={7} />}
        <Switch label={t.showLanguages} value={s.showLanguages} onChange={(showLanguages) => up({ showLanguages })} />
        {s.showLanguages && <Field label={t.languagesLabel} value={s.languages} onChange={(languages) => up({ languages })} maxLength={60} />}
      </Section>
    </>
  );
}

// Streak
function Streak({ c, set, t }: Props) {
  const s = c.streak;
  const up = (v: Partial<Config["streak"]>) => set((c) => ({ ...c, streak: { ...c.streak, ...v } }));
  return (
    <>
      <Section title={t.secText}>
        <Field label={t.title} value={s.title} onChange={(title) => up({ title })} maxLength={40} />
        <Field label={t.unit} value={s.days} onChange={(days) => up({ days })} maxLength={10} />
      </Section>
      <Tiles tiles={s.tiles} onChange={(tiles) => up({ tiles })} t={t} kinds={PROFILE_KINDS} max={3} />
    </>
  );
}

// Socials
function Socials({ c, set, t }: Props) {
  const st = c.socials;
  const items = st.items.map((s) => ({ icon: s.icon, label: s.url }));
  const up = (v: Partial<Config["socials"]>) => set((c) => ({ ...c, socials: { ...c.socials, ...v } }));
  return (
    <>
    <Section title={t.socialView}>
      <Segmented value={st.variant} onChange={(variant) => up({ variant })} options={[["icon", t.socialIcons], ["chip", t.socialChips]]} />
      <Switch label={t.cardBg} value={!!st.card} onChange={(card) => up({ card })} />
      <div className="chips-wrap">
        {(Object.keys(t.socialFills) as Config["socials"]["fill"][]).map((f) => (
          <motion.button key={f} type="button" layout className={`filter-chip${st.fill === f ? " on" : ""}`} onClick={() => up({ fill: f })} whileTap={{ scale: 0.92 }} transition={bouncy}>
            {st.fill === f && <Glyph name="check" size={18} />}
            {t.socialFills[f]}
          </motion.button>
        ))}
      </div>
    </Section>
    <Section title={t.shape}>
      {st.variant === "icon" ? (
        <ShapePicker value={st.shape} onChange={(shape) => up({ shape })} allowAuto autoLabel={t.mix} />
      ) : (
        <Segmented value={st.shape === "soft" ? "soft" : "pill"} onChange={(v) => up({ shape: v === "soft" ? "soft" : undefined })} options={[["pill", t.rounded], ["soft", t.squarish]]} />
      )}
    </Section>
    <Section title={t.socialUrl}>
      <ItemList
        items={items}
        onChange={(v) => up({ items: v.map((i) => ({ icon: i.icon, url: i.label })) })}
        t={t}
        max={8}
        prefer="brands"
        fresh={{ icon: "brand:github", label: "https://" }}
      />
    </Section>
    </>
  );
}

// Buttons
function Buttons({ c, set, t }: Props) {
  const items = c.buttons.items;
  const up = (next: typeof items) => set((c) => ({ ...c, buttons: { ...c.buttons, items: next } }));
  return (
    <>
      <AnimatePresence initial={false}>
        {items.map((b, i) => {
          const setB = (v: Partial<typeof b>) => up(items.map((x, j) => (j === i ? { ...x, ...v } : x)));
          return (
            <motion.div key={i} className="group-card" layout initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, scale: 0.95 }} transition={spring}>
              <div className="group-head">
                <IconSelect value={b.icon} onChange={(icon) => setB({ icon })} t={t} />
                <Field value={b.label} placeholder={t.label} onChange={(label) => setB({ label })} maxLength={28} />
                <IconButton icon="delete" title={t.remove} onClick={() => up(items.filter((_, j) => j !== i))} />
              </div>
              <Field label={t.link} value={b.url} placeholder={t.linkPlaceholder} onChange={(url) => setB({ url })} />
              <Segmented value={b.style} onChange={(style) => setB({ style })} options={[["filled", t.filled], ["tonal", t.tonal]]} />
            </motion.div>
          );
        })}
      </AnimatePresence>
      {items.length < 4 && (
        <Button kind="outlined" icon="add" onClick={() => up([...items, { icon: "link", label: "Link", url: "https://", style: "tonal" }])}>
          {t.add}
        </Button>
      )}
      <Section title={t.secOptions}>
        <Switch label={t.cardBg} value={!!c.buttons.card} onChange={(card) => set((c) => ({ ...c, buttons: { ...c.buttons, card } }))} />
      </Section>
    </>
  );
}

// Activity cards: what each one shows and how much of it.
// When a range changes, the number in the caption follows it.
function recap(caption: string, from: number, to: number) {
  return caption.replace(new RegExp(`\\b${from}\\b`), String(to));
}

function Range({ label, value, options, onChange }: { label: string; value: number; options: number[]; onChange: (v: number) => void }) {
  return (
    <Section title={label}>
      <Segmented value={String(value)} onChange={(v) => onChange(Number(v))} options={options.map((n) => [String(n), String(n)] as [string, string])} />
    </Section>
  );
}

function CardText({ id, c, set, t }: Props & { id: "overview" | "contrib" | "heatmap" }) {
  if (id === "overview") {
    const v = c.overview;
    const up = (x: Partial<typeof v>) => set((c) => ({ ...c, overview: { ...c.overview, ...x } }));
    return (
      <>
        <Section title={t.secText}>
          <Field label={t.title} value={v.title} onChange={(title) => up({ title })} maxLength={40} />
        </Section>
        <Tiles tiles={v.tiles} onChange={(tiles) => up({ tiles })} t={t} kinds={PROFILE_KINDS} max={4} />
        <Section title={t.secOptions}>
          <Switch label={t.showStrip} value={v.showStrip} onChange={(showStrip) => up({ showStrip })} />
          {v.showStrip && <Field label={t.caption} value={v.caption} onChange={(caption) => up({ caption })} maxLength={40} />}
        </Section>
        {v.showStrip && <Range label={t.rangeDays} value={v.days} options={[14, 30, 60, 90]} onChange={(days) => up({ days, caption: recap(v.caption, v.days, days) })} />}
      </>
    );
  }
  if (id === "contrib") {
    const v = c.contrib;
    const up = (x: Partial<typeof v>) => set((c) => ({ ...c, contrib: { ...c.contrib, ...x } }));
    return (
      <>
        <Section title={t.secText}>
          <Field label={t.title} value={v.title} onChange={(title) => up({ title })} maxLength={40} />
          <Field label={t.caption} value={v.caption} onChange={(caption) => up({ caption })} maxLength={40} />
        </Section>
        <Range label={t.rangeMonths} value={v.months} options={[3, 6, 9, 12]} onChange={(months) => up({ months, caption: recap(v.caption, v.months, months) })} />
        <Section title={t.secOptions}>
          <Switch label={t.showValues} value={v.values} onChange={(values) => up({ values })} />
        </Section>
      </>
    );
  }
  const v = c.heatmap;
  const up = (x: Partial<typeof v>) => set((c) => ({ ...c, heatmap: { ...c.heatmap, ...x } }));
  return (
    <>
      <Section title={t.secText}>
        <Field label={t.title} value={v.title} onChange={(title) => up({ title })} maxLength={40} />
        <Field label={t.caption} value={v.caption} onChange={(caption) => up({ caption })} maxLength={40} />
      </Section>
      <Range label={t.rangeWeeks} value={v.weeks} options={[13, 26, 39, 52]} onChange={(weeks) => up({ weeks, caption: recap(v.caption, v.weeks, weeks) })} />
      <Section title={t.cellShape}>
        <Segmented value={v.cell} onChange={(cell) => up({ cell })} options={[["square", t.cellSquare], ["round", t.cellRound], ["dot", t.cellDot]]} />
        <Switch label={t.showLegend} value={v.legend} onChange={(legend) => up({ legend })} />
      </Section>
    </>
  );
}

// Divider
const DIVIDER_SHAPES: DividerShape[] = ["line", "dashed", "dotted", "wave", "zigzag"];
const ALIGNS: Align[] = ["left", "center", "right"];

function DividerEditor({ id, c, set, t, onRemove }: Props & { id: string; onRemove: () => void }) {
  const dv = c.dividers.find((x) => `divider-${x.id}` === id);
  if (!dv) return null;
  const up = (x: Partial<Divider>) => set((c) => ({ ...c, dividers: c.dividers.map((d) => (d.id === dv.id ? { ...d, ...x } : d)) }));
  return (
    <>
      <Section title={t.dividerShape}>
        <div className="chips-wrap">
          {DIVIDER_SHAPES.map((s) => (
            <motion.button key={s} type="button" layout className={`filter-chip${dv.shape === s ? " on" : ""}`} onClick={() => up({ shape: s })} whileTap={{ scale: 0.92 }} transition={bouncy}>
              {dv.shape === s && <Glyph name="check" size={18} />}
              {t.dividerShapes[s]}
            </motion.button>
          ))}
        </div>
      </Section>
      <Section title={t.align}>
        <Segmented value={dv.align} onChange={(align) => up({ align })} options={ALIGNS.map((a) => [a, t.aligns[a]] as [Align, string])} />
      </Section>
      <Section title={t.secLabel}>
        <Field label={t.dividerText} value={dv.text} placeholder={t.dividerTextPlaceholder} onChange={(text) => up({ text })} maxLength={30} />
        <div className="inline">
          <span className="field-label">{t.dividerIcon}</span>
          <IconSelect value={dv.icon || undefined} onChange={(icon) => up({ icon })} t={t} empty="–" />
          {dv.icon && <Button kind="text" onClick={() => up({ icon: "" })}>{t.remove}</Button>}
        </div>
      </Section>
      <Button kind="text" icon="delete" onClick={onRemove}>{t.removeDivider}</Button>
    </>
  );
}

// Repository stats: the title and the labels under each figure
function RepoStats({ c, set, t }: Props) {
  const s = c.repostats;
  const up = (v: Partial<Config["repostats"]>) => set((c) => ({ ...c, repostats: { ...c.repostats, ...v } }));
  return (
    <>
      <Section title={t.secText}>
        <Field label={t.title} value={s.title} onChange={(title) => up({ title })} maxLength={40} />
      </Section>
      <Tiles tiles={s.tiles} onChange={(tiles) => up({ tiles })} t={t} kinds={REPO_KINDS} max={8} />
      <Section title={t.secOptions}>
        <Field label={t.statNoRelease} value={s.noRelease} onChange={(noRelease) => up({ noRelease })} maxLength={24} />
        <Switch label={t.showBuild} value={s.showBuild} onChange={(showBuild) => up({ showBuild })} />
        <Switch label={t.showDate} value={s.showDate} onChange={(showDate) => up({ showDate })} />
        <Switch label={t.showTopics} value={s.showTopics} onChange={(showTopics) => up({ showTopics })} />
      </Section>
      {s.showBuild && <Section title={t.statLabels}>
        <Field label={t.statPassing} value={s.passing} onChange={(passing) => up({ passing })} maxLength={30} />
        <Field label={t.statFailing} value={s.failing} onChange={(failing) => up({ failing })} maxLength={30} />
        <Field label={t.statRunning} value={s.running} onChange={(running) => up({ running })} maxLength={30} />
      </Section>}
    </>
  );
}

// Screenshots. Pictures are shrunk and kept inside the setup, since a README image cannot load other files.
const readData = (file: Blob) =>
  new Promise<string>((done, fail) => {
    const r = new FileReader();
    r.onload = () => done(String(r.result));
    r.onerror = () => fail(r.error);
    r.readAsDataURL(file);
  });

function shrink(source: CanvasImageSource, width: number, height: number) {
  const scale = Math.min(1, 960 / width);
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(height * scale);
  const g = canvas.getContext("2d")!;
  g.fillStyle = "#fff";
  g.fillRect(0, 0, canvas.width, canvas.height);
  g.drawImage(source, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL("image/jpeg", 0.8);
}

async function toShot(file: File): Promise<Shot> {
  const name = file.name.replace(/\.[^.]+$/, "").replace(/[-_]+/g, " ").slice(0, 40);
  // A small GIF is kept as it is, so it keeps moving.
  if (file.type === "image/gif" && file.size <= 1_500_000) return { image: await readData(file), caption: name };
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    return { image: shrink(img, img.naturalWidth || 960, img.naturalHeight || 600), caption: name };
  } finally {
    URL.revokeObjectURL(url);
  }
}

function Screenshots({ c, set, t }: Props) {
  const s = c.screenshots;
  const up = (v: Partial<Config["screenshots"]>) => set((c) => ({ ...c, screenshots: { ...c.screenshots, ...v } }));
  const keys = useKeys(s.items.length);
  const byKey = new Map(keys.current.map((k, i) => [k, s.items[i]]));
  const reorder = (next: string[]) => {
    keys.current = next;
    up({ items: next.map((k) => byKey.get(k)!) });
  };
  const change = (i: number, v: Shot) => up({ items: s.items.map((x, j) => (j === i ? v : x)) });
  const add = async (files: File[]) => {
    for (const file of files) {
      const shot = await toShot(file).catch(() => null);
      if (shot) set((c) => (c.screenshots.items.length >= 8 ? c : { ...c, screenshots: { ...c.screenshots, items: [...c.screenshots.items, shot] } }));
    }
  };
  return (
    <>
      <Section title={t.secText}>
        <Field label={t.title} value={s.title} onChange={(title) => up({ title })} maxLength={40} />
        <Field label={t.caption} value={s.caption} onChange={(caption) => up({ caption })} maxLength={120} />
      </Section>
      <Section title={t.layout}>
        <Segmented value={s.layout} onChange={(layout) => up({ layout })} options={[["carousel", t.carousel], ["grid", t.grid]]} />
      </Section>
      <Section title={t.pictures}>
        <div className="item-list">
          <Reorder.Group axis="y" values={keys.current} onReorder={reorder} as="div" className="rows">
            <AnimatePresence initial={false}>
              {keys.current.map((k, i) => {
                const shot = s.items[i];
                return (
                  <ListCard key={k} id={k} t={t} name={shot.caption} placeholder={t.caption} maxLength={40} onName={(caption) => change(i, { ...shot, caption })}
                    onRemove={() => { keys.current = keys.current.filter((x) => x !== k); up({ items: s.items.filter((_, j) => j !== i) }); }}
                    icon={<img className="shot-thumb" src={shot.image} alt="" draggable={false} />}
                  >
                  </ListCard>
                );
              })}
            </AnimatePresence>
          </Reorder.Group>
          {s.items.length < 8 && (
            <label className="from-avatar file">
              <Glyph name="add_photo_alternate" size={22} />
              {t.addShot}
              <input type="file" accept="image/*" multiple onChange={(e) => { add([...(e.target.files ?? [])]); e.target.value = ""; }} />
            </label>
          )}
        </div>
      </Section>
    </>
  );
}

// Installation, build and usage: a title, a caption and a list of commands
function CodeCard({ id, c, set, t }: Props & { id: "install" | "build" | "usage" }) {
  const v = c[id];
  const up = (x: Partial<typeof v>) => set((c) => ({ ...c, [id]: { ...c[id], ...x } }));
  return (
    <>
      <Section title={t.secText}>
        <Field label={t.title} value={v.title} onChange={(title) => up({ title })} maxLength={40} />
        <Field label={t.caption} value={v.caption} onChange={(caption) => up({ caption })} multiline maxLength={140} />
      </Section>
      <Section title={t.commands}>
        <p className="note">{t.commandsNote}</p>
        <FieldList
          items={v.lines}
          onChange={(lines) => up({ lines })}
          t={t}
          max={10}
          fresh=""
          fields={[{ get: (x) => x, set: (_, s) => s, placeholder: t.commandsPlaceholder, mono: true }]}
        />
      </Section>
    </>
  );
}

function Shortcuts({ c, set, t }: Props) {
  const s = c.shortcuts;
  const up = (v: Partial<Config["shortcuts"]>) => set((c) => ({ ...c, shortcuts: { ...c.shortcuts, ...v } }));
  return (
    <>
      <Section title={t.secText}>
        <Field label={t.title} value={s.title} onChange={(title) => up({ title })} maxLength={40} />
      </Section>
      <Section title={t.blocks.shortcuts}>
        <p className="note">{t.shortcutsNote}</p>
        <FieldList
          items={s.items}
          onChange={(items) => up({ items })}
          t={t}
          max={8}
          fresh={{ keys: "", label: "" }}
          fields={[
            { get: (x) => x.keys, set: (x, keys) => ({ ...x, keys }), placeholder: t.keysPlaceholder, narrow: true },
            { get: (x) => x.label, set: (x, label) => ({ ...x, label }), placeholder: t.actionPlaceholder },
          ]}
        />
      </Section>
    </>
  );
}

function Architecture({ c, set, t }: Props) {
  const a = c.architecture;
  const up = (v: Partial<Config["architecture"]>) => set((c) => ({ ...c, architecture: { ...c.architecture, ...v } }));
  return (
    <>
      <Section title={t.secText}>
        <Field label={t.title} value={a.title} onChange={(title) => up({ title })} maxLength={40} />
      </Section>
      <Section title={t.tree}>
        <label className="field tree-field">
          <textarea value={a.tree} rows={Math.min(16, Math.max(8, a.tree.split("\n").length + 1))} placeholder={t.treePlaceholder} spellCheck={false} maxLength={2000} onChange={(e) => up({ tree: e.target.value })} />
        </label>
        <p className="note">{t.treeNote}</p>
      </Section>
    </>
  );
}

function Languages({ c, set, t }: Props) {
  return (
    <Section title={t.secText}>
      <Field label={t.title} value={c.languages.title} onChange={(title) => set((c) => ({ ...c, languages: { ...c.languages, title } }))} maxLength={40} />
      <p className="note">{t.languagesNote}</p>
    </Section>
  );
}

function CardRow({ id, card, onChange, onRemove, t }: { id: string; card: InfoCard; onChange: (v: InfoCard) => void; onRemove: () => void; t: Dict }) {
  return (
    <ListCard id={id} t={t} name={card.title} placeholder={t.cardTitle} maxLength={30} onName={(title) => onChange({ ...card, title })} onRemove={onRemove}
      icon={<IconSelect value={card.icon} onChange={(icon) => onChange({ ...card, icon })} t={t} />}
    >
      <Field value={card.text} placeholder={t.cardText} multiline rows={4} maxLength={220} onChange={(text) => onChange({ ...card, text })} />
    </ListCard>
  );
}

function Contributing({ c, set, t }: Props) {
  const s = c.contributing;
  const cards = s.cards;
  const up = (v: Partial<Config["contributing"]>) => set((c) => ({ ...c, contributing: { ...c.contributing, ...v } }));
  const keys = useKeys(cards.length);
  const byKey = new Map(keys.current.map((k, i) => [k, cards[i]]));
  const reorder = (next: string[]) => {
    keys.current = next;
    up({ cards: next.map((k) => byKey.get(k)!) });
  };
  return (
    <>
      <Section title={t.secText}>
        <Field label={t.title} value={s.title} onChange={(title) => up({ title })} maxLength={40} />
      </Section>
      <Section title={t.secCards}>
        <div className="item-list">
          <Reorder.Group axis="y" values={keys.current} onReorder={reorder} as="div" className="rows">
            <AnimatePresence initial={false}>
              {keys.current.map((k, i) => (
                <CardRow key={k} id={k} card={cards[i]} t={t}
                  onChange={(v) => up({ cards: cards.map((x, j) => (j === i ? v : x)) })}
                  onRemove={() => { keys.current = keys.current.filter((x) => x !== k); up({ cards: cards.filter((_, j) => j !== i) }); }}
                />
              ))}
            </AnimatePresence>
          </Reorder.Group>
          {cards.length < 6 && (
            <Button kind="tonal" icon="add" onClick={() => up({ cards: [...cards, { icon: "star", title: "", text: "" }] })}>
              {t.addCard}
            </Button>
          )}
        </div>
      </Section>
    </>
  );
}

function License({ c, set, t }: Props) {
  const s = c.license;
  const up = (v: Partial<Config["license"]>) => set((c) => ({ ...c, license: { ...c.license, ...v } }));
  return (
    <Section title={t.secText}>
      <Field label={t.title} value={s.title} onChange={(title) => up({ title })} maxLength={40} />
      <Field label={t.licenseName} value={s.name} onChange={(name) => up({ name })} maxLength={40} />
      <Field label={t.licenseText} value={s.text} onChange={(text) => up({ text })} multiline maxLength={160} />
    </Section>
  );
}

// Style
export const SEEDS = ["#FF5CA8", "#B36CFF", "#5C7CFF", "#2BB3C0", "#3DAA6B", "#C9A800", "#FF8A3D", "#E5484D"];

function Style({ c, set, t, avatarSeed, onReset, onImage }: Props & { avatarSeed: string | null; onReset: () => void; onImage: (f: File) => void }) {
  const preset = activePreset(c);
  const presets = presetsFor(c);
  const names: Record<string, string> = c.mode === "repo" ? t.repoPresets : t.presets;
  return (
    <>
      <Section title={t.templates}>
        <div className="presets">
          {Object.keys(presets).map((id) => (
            <motion.button key={id} type="button" className={`preset${preset === id ? " on" : ""}`} onClick={() => set((c) => applyPreset(c, id))} whileTap={{ scale: 0.94 }} transition={bouncy}>
              <span className="preset-bars">
                {presets[id].slice(0, 5).map((b) => (
                  <span key={b} className={`bar bar-${b}`} />
                ))}
              </span>
              <span>{names[id]}</span>
            </motion.button>
          ))}
        </div>
      </Section>
      <Section title={t.seed}>
        <div className="swatches">
          {SEEDS.map((s) => (
            <motion.button key={s} type="button" className={`swatch${c.seed.toUpperCase() === s ? " on" : ""}`} style={{ background: s }} onClick={() => set((c) => ({ ...c, seed: s, seedFromAvatar: false }))} whileTap={{ scale: 0.85 }} whileHover={{ scale: 1.1 }} transition={bouncy} aria-label={s}>
              {c.seed.toUpperCase() === s && <Glyph name="check" size={20} />}
            </motion.button>
          ))}
          <label className={`swatch custom${!SEEDS.includes(c.seed.toUpperCase()) ? " on" : ""}`} title={t.custom} style={{ background: c.seed }}>
            <Glyph name="palette" size={20} />
            <input type="color" value={c.seed} onChange={(e) => set((c) => ({ ...c, seed: e.target.value.toUpperCase(), seedFromAvatar: false }))} />
          </label>
        </div>
        <label className="from-avatar file">
          <Glyph name="add_photo_alternate" size={22} />
          {t.fromImage}
          <input type="file" accept="image/*" onChange={(e) => { const f = e.target.files?.[0]; if (f) onImage(f); e.target.value = ""; }} />
        </label>
        {avatarSeed && (
          <button type="button" className={`from-avatar${c.seedFromAvatar ? " on" : ""}`} onClick={() => set((c) => ({ ...c, seed: avatarSeed, seedFromAvatar: true }))}>
            <span className="dot" style={{ background: avatarSeed }} />
            {t.fromAvatar}
          </button>
        )}
      </Section>
      <Section title={t.scheme}>
        <div className="chips-wrap">
          {(Object.keys(t.schemes) as SchemeName[]).map((s) => (
            <motion.button key={s} type="button" layout className={`filter-chip${c.scheme === s ? " on" : ""}`} onClick={() => set((c) => ({ ...c, scheme: s }))} whileTap={{ scale: 0.92 }} transition={bouncy}>
              {c.scheme === s && <Glyph name="check" size={18} />}
              {t.schemes[s]}
            </motion.button>
          ))}
        </div>
      </Section>
      <Section title={t.secOptions}>
        <Switch label={t.iconFill} value={c.iconFill !== false} onChange={(iconFill) => set((c) => ({ ...c, iconFill }))} />
        <Switch label={t.motion} value={c.motion} onChange={(motion) => set((c) => ({ ...c, motion }))} />
      </Section>
      <Button kind="text" icon="restart_alt" onClick={onReset}>{t.reset}</Button>
    </>
  );
}

export function SheetBody({ id, onRemoveDivider, ...p }: Props & { id: SheetId; avatarSeed: string | null; onReset: () => void; onImage: (f: File) => void; onRemoveDivider: () => void }) {
  if (id.startsWith("divider-")) return <DividerEditor id={id} onRemove={onRemoveDivider} {...p} />;
  if (id === "hero") return <Hero {...p} />;
  if (id === "about" || id === "features") return <Groups id={id} {...p} />;
  if (id === "stack") return <Stack {...p} />;
  if (id === "projects") return <Projects {...p} />;
  if (id === "stats") return <Stats {...p} />;
  if (id === "buttons") return <Buttons {...p} />;
  if (id === "overview" || id === "contrib" || id === "heatmap") return <CardText id={id} {...p} />;
  if (id === "repostats") return <RepoStats {...p} />;
  if (id === "screenshots") return <Screenshots {...p} />;
  if (id === "install" || id === "build" || id === "usage") return <CodeCard id={id} {...p} />;
  if (id === "shortcuts") return <Shortcuts {...p} />;
  if (id === "architecture") return <Architecture {...p} />;
  if (id === "languages") return <Languages {...p} />;
  if (id === "contributing") return <Contributing {...p} />;
  if (id === "license") return <License {...p} />;
  if (id === "streak") return <Streak {...p} />;
  if (id === "socials") return <Socials {...p} />;
  return <Style {...p} />;
}
