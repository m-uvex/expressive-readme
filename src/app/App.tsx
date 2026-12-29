import { hexFromArgb, sourceColorFromImage } from "@material/material-color-utilities";
import { AnimatePresence, motion } from "motion/react";
import { useCallback, useDeferredValue, useEffect, useMemo, useRef, useState, type PointerEvent as Press, type CSSProperties, type ReactNode } from "react";
import { deflateSync, inflateSync, strFromU8, strToU8 } from "fflate";
import { allSections, applyProfileParts, applyRepo, cardFilled, cardNames, CARDS, codeUnder, defaults, fetchTree, followsTree, galleryStep, hotsOf, linkedKeys, mapSections, putTodos, readProfileReadme, readTodos, palette, render, repoDefaults, REPO_URL, resolveConfig, rowPrefix, shotPaths, tokenGroups, usedIcons, varsOf, withDefaults, withShotImages, withSteps, withTree, type Config, type Data, type GalleryData, type Hot, type Lang, type ListData, type Mode, type Repo, type RepoCard, type ShapeName, type Steps, type Todos, type TreeData } from "../render";
import { buildZip, DEMO, DEMO_AVATAR, DEMO_LOGIN, DEMO_REPO, DEMO_REPO_NAME, DEMO_TODO, demoConfig, existingProfile, fetchLinked, fetchShotImages, fetchText, hasIcon, LoadError, loadAllIcons, loadProfile, loadRenderer, loadRepo, PROFILE_REPO, profileFiles, store } from "./data";
import { checkUpdates, existingReadme, install, InstallError, requestCode, submitToken, useDeployKey as addDeployKey, usePulls as allowPulls, waitForToken, whoami, type DeviceCode, type Updates } from "./install";
import { SheetBody, type SheetId } from "./editors";
import { DICTS, type Dict } from "./i18n";
import { duplicate, fromPreset } from "./library";
import { RepoPreview, type Listing } from "./preview";
import { SavedMenu } from "./saved";
import { addressOf, dropSave, getSave, isPrivate, keyOf, lastKey, listSaves, save, saveKey, setAside, setLast, setPrivate, type Save, type View } from "./saves";
import { cardItems, Library, Outline, Sidebar, type SideTab } from "./sidebar";
import { TagContext } from "./tags";
import { bouncy, Button, Glyph, IconButton, Morph, spring, Switch, useCycle } from "./ui";

type Theme = "system" | "light" | "dark";
const OLD_BLOCKS = ["hero", "socials", "about", "stack", "projects", "stats", "overview", "contrib", "heatmap", "streak", "divider-wave", "buttons"];
const DEMO_LISTING: Listing = {
  dirs: ["action", "docs", "fonts", "proxy", "public", "scripts", "src"],
  files: [".gitignore", "LICENSE", "action.yml", "index.html", "package-lock.json", "package.json", "tsconfig.json", "vite.config.ts"],
};
const CYCLE: ShapeName[] = ["cookie", "clover", "sunny", "flower", "gem", "soft", "cookie12"];

// Storage
function read<T>(key: string, fallback: T): T {
  try {
    const v = localStorage.getItem(key);
    return v ? (JSON.parse(v) as T) : fallback;
  } catch {
    return fallback;
  }
}

function write(key: string, v: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(v));
  } catch {}
}

function initialLang(): Lang {
  const saved = read<Lang | null>("ep:lang", null);
  return saved ?? "en";
}

function migrate(c: Config | null, lang: Lang, mode: Mode = "profile"): Config {
  // v1 saves one block per key; v2 saves a list of cards. Both open; v2 passes through as is.
  if (!c || (c.version !== 1 && c.version !== 2 && !Array.isArray(c.cards))) return demoConfig(mode, lang);
  return withDefaults({ ...c, mode: c.mode ?? mode }, lang);
}

const isDemoOf = (c: Config) => c.login === DEMO_LOGIN && (c.mode !== "repo" || c.repoName === DEMO_REPO_NAME);

// What a mode had open last, or the newest setup it has, or the demo.
function lastSetup(view: View, lang: Lang): Config {
  const mode = view === "profile" ? "profile" : "repo";
  const own = listSaves().filter((x) => (x.config.mode === "repo") === (mode === "repo") && !x.copy && isPrivate(x.key) === (view === "private"));
  const last = lastKey(view) ?? "";
  const found = isPrivate(last) === (view === "private") ? getSave(last) : null;
  return migrate((found ?? own[0])?.config ?? null, lang, mode);
}

function retranslate<T>(value: T, from: unknown, to: unknown): T {
  if (typeof value === "string") return (value === from && typeof to === "string" ? to : value) as T;
  if (Array.isArray(value)) {
    if (!Array.isArray(from) || !Array.isArray(to) || from.length !== value.length || to.length !== value.length) return value;
    return value.map((v, i) => retranslate(v, from[i], to[i])) as T;
  }
  if (value && typeof value === "object" && from && to && typeof from === "object" && typeof to === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value)) out[k] = retranslate(v, (from as any)[k], (to as any)[k]);
    return out as T;
  }
  return value;
}

// Share
// Uploaded pictures and embedded screenshots are far too large for a link, so the link leaves them
// out; repository-path shots survive, they are just paths.
function stripHeavy(c: Config): Config {
  const light = mapSections<GalleryData>(c, "gallery", (g) => ({ ...g, items: (g.items ?? []).map((x) => (x.image?.startsWith("data:") ? { path: x.path, caption: x.caption } : x)) }));
  return mapSections<Config["hero"]>(light, "hero", (h) => ({ ...h, avatarImage: undefined }));
}

function encode(c: Config) {
  const bin = deflateSync(strToU8(JSON.stringify(stripHeavy(c))), { level: 9 });
  let s = "";
  for (const b of bin) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function decode(s: string): Config | null {
  try {
    const bin = atob(s.replace(/-/g, "+").replace(/_/g, "/"));
    return JSON.parse(strFromU8(inflateSync(Uint8Array.from(bin, (ch) => ch.charCodeAt(0)))));
  } catch {
    return null;
  }
}

function sharedFromHash() {
  const m = /[#&]c=([^&]+)/.exec(location.hash);
  return m ? decode(m[1]) : null;
}

// Somebody else's look on a fresh profile: colors, the order of the cards and how each one is drawn, but
// none of their words.
function remixFrom(theirs: Config, lang: Lang, login: string): Config {
  const base = defaults(login, lang);
  const look = { ...base, seed: theirs.seed ?? base.seed, seedFromAvatar: false, scheme: theirs.scheme ?? base.scheme, motion: theirs.motion ?? base.motion };
  if (theirs.mode === "repo") return look;
  const cards = migrate(theirs, lang).cards ?? [];
  const like = (card: RepoCard) => cards.findIndex((k) => k.id === card.id && k.type === card.type);
  const styled = (base.cards ?? []).map((card) => {
    const from = cards[like(card)];
    if (!from) return { ...card, hidden: card.type !== "hero" };
    if (card.type === "hero") {
      const { avatarShape, avatarMotion, haloShape, typing, decor } = from.data as Config["hero"];
      return { ...card, data: { ...card.data, avatarShape, avatarMotion, haloShape, typing, decor } as RepoCard["data"] };
    }
    const layout = (from.data as { layout?: string }).layout;
    return { ...card, hidden: from.hidden, look: from.look, data: (layout ? { ...card.data, layout } : card.data) as RepoCard["data"] };
  });
  return { ...look, cards: styled.sort((a, b) => like(a) - like(b)) };
}

// Preview
function useBlobUrls(files: Record<string, string>) {
  const cache = useRef(new Map<string, { svg: string; url: string }>());
  return useMemo(() => {
    const out: Record<string, string> = {};
    for (const [path, svg] of Object.entries(files)) {
      const hit = cache.current.get(path);
      if (hit && hit.svg === svg) {
        out[path] = hit.url;
        continue;
      }
      if (hit) setTimeout(() => URL.revokeObjectURL(hit.url), 4000);
      const url = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" }));
      cache.current.set(path, { svg, url });
      out[path] = url;
    }
    return out;
  }, [files]);
}

function useDark(theme: Theme) {
  const [sys, setSys] = useState(() => matchMedia("(prefers-color-scheme: dark)").matches);
  useEffect(() => {
    const m = matchMedia("(prefers-color-scheme: dark)");
    const on = () => setSys(m.matches);
    m.addEventListener("change", on);
    return () => m.removeEventListener("change", on);
  }, []);
  return theme === "system" ? sys : theme === "dark";
}

function useWide() {
  const [wide, setWide] = useState(() => innerWidth > 900);
  useEffect(() => {
    const on = () => setWide(innerWidth > 900);
    addEventListener("resize", on);
    return () => removeEventListener("resize", on);
  }, []);
  return wide;
}

type Opening = "refresh" | "open" | "refill";
// A button in the message at the bottom.
interface Offer {
  label: string;
  run: () => void;
}
const NO_TODOS: { key: string; files: Todos } = { key: "", files: new Map() };

const kebab = (s: string) => s.replace(/[A-Z]/g, (m) => "-" + m.toLowerCase());

// App
export default function App() {
  const [lang, setLang] = useState<Lang>(initialLang);
  const t = DICTS[lang];
  const [shared] = useState(sharedFromHash);
  const [from] = useState(() => new URLSearchParams(location.search).get("from"));
  const [config, setConfig] = useState<Config>(() => {
    if (!shared) return lastSetup(read<View>("ep:mode", "profile"), lang);
    const next = migrate(shared, lang, shared.mode ?? "profile");
    if (!isDemoOf(next)) setAside(keyOf(next), next);
    return next;
  });
  const mode: Mode = config.mode === "repo" ? "repo" : "profile";
  // Private repositories are repositories that are read with the token.
  const [secret, setSecret] = useState(() => isPrivate(keyOf(config)));
  const view: View = mode === "repo" && secret ? "private" : mode;
  // Counts openings, so an answer for a setup that was left meanwhile is dropped.
  const run = useRef(0);
  const [theme, setTheme] = useState<Theme>(() => read<Theme>("ep:theme", "system"));
  const dark = useDark(theme);
  const wide = useWide();
  const [base, setData] = useState<Data>(() => (config.mode === "repo" && config.login === DEMO_LOGIN ? DEMO_REPO : DEMO));
  // GitHub projects added by address, with what GitHub says about them.
  const [linked, setLinked] = useState<Record<string, Repo>>({});
  const data = useMemo(() => (Object.keys(linked).length ? { ...base, linked } : base), [base, linked]);
  const [exact, setExact] = useState(false);
  const [avatar, setAvatar] = useState<string | null>(() => (config.mode !== "repo" && config.login === DEMO_LOGIN ? DEMO_AVATAR : null));
  const [avatarSeed, setAvatarSeed] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [input, setInput] = useState(config.login === DEMO_LOGIN ? "" : mode === "repo" ? `${config.login}/${config.repoName}` : config.login);
  const [sheet, setSheet] = useState<SheetId | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [offer, setOffer] = useState<Offer | null>(null);
  const [tab, setTab] = useState<SideTab>("cards");
  const [drawer, setDrawer] = useState(false);
  // The card new ones go after: the last one picked.
  const [anchor, setAnchor] = useState<string | null>(null);
  const [drag, setDrag] = useState<Drag | null>(null);
  const [dialog, setDialog] = useState(false);
  const [iconsTick, setIconsTick] = useState(0);
  const isDemo = isDemoOf(config);
  const key = keyOf(config);
  const demoData = mode === "repo" ? DEMO_REPO : DEMO;
  const [landing, setLanding] = useState(Boolean(from));
  const field = useRef<HTMLInputElement>(null);
  // A token for private repositories. Kept in the browser only when the user asks for it, and never
  // written into the setup, the share link or the generated files.
  const [readToken, setToken] = useState(() => { try { return localStorage.getItem("ep:readToken") ?? ""; } catch { return ""; } });
  const [remember, setRemember] = useState(() => { try { return localStorage.getItem("ep:readTokenRemember") === "1"; } catch { return false; } });
  const [tokenOpen, setTokenOpen] = useState(false);
  const [modeOpen, setModeOpen] = useState(false);
  const token = secret ? readToken : "";
  const [previewing, setPreviewing] = useState(false);
  const [listing, setListing] = useState<Listing | null>(null);
  const [steps, setSteps] = useState<Steps>({});
  const [shotImages, setShotImages] = useState<Record<string, string>>({});
  const [treeBusy, setTreeBusy] = useState(false);
  const [todos, setTodos] = useState<{ key: string; files: Todos }>(NO_TODOS);
  const [todoBusy, setTodoBusy] = useState(false);
  const [todoTick, setTodoTick] = useState(0);
  const factsRef = useRef<{ owner: string; name: string; branch: string } | null>(null);
  // The latest config, for callbacks that need to build on it without waiting for a render.
  const configRef = useRef(config);
  useEffect(() => {
    configRef.current = config;
  }, [config]);

  const set = useCallback((fn: (c: Config) => Config) => setConfig(fn), []);

  const saveToken = (value: string, keep: boolean) => {
    setToken(value);
    setRemember(keep);
    try {
      if (value && keep) localStorage.setItem("ep:readToken", value);
      else localStorage.removeItem("ep:readToken");
      localStorage.setItem("ep:readTokenRemember", keep ? "1" : "0");
    } catch {}
  };

  useEffect(() => {
    save(config);
    setLast(view, keyOf(config));
    write("ep:mode", view);
  }, [config, view]);
  useEffect(() => write("ep:theme", theme), [theme]);
  useEffect(() => {
    write("ep:lang", lang);
    document.documentElement.lang = lang;
  }, [lang]);

  useEffect(() => {
    if (!toast) return;
    const id = setTimeout(() => {
      setToast(null);
      setOffer(null);
    }, offer ? 8000 : 4200);
    return () => clearTimeout(id);
  }, [toast, offer]);

  useEffect(() => {
    if (usedIcons(config, data).some((n) => !hasIcon(n))) loadAllIcons().then(() => setIconsTick((x) => x + 1)).catch(() => {});
  }, [config, data]);

  const p = useMemo(() => palette(config.seed, config.scheme, dark), [config.seed, config.scheme, dark]);
  useEffect(() => {
    const root = document.documentElement;
    for (const [k, v] of Object.entries(p)) root.style.setProperty(`--${kebab(k)}`, v);
    root.style.colorScheme = dark ? "dark" : "light";
    root.dataset.theme = dark ? "dark" : "light";
  }, [p, dark]);

  // Everything that belongs to the setup on screen and not to the one that comes next.
  const clearView = () => {
    setSheet(null);
    setAnchor(null);
    setTab("cards");
    setOffer(null);
    setShotImages({});
    setTodos(NO_TODOS);
    setAvatarSeed(null);
    setSteps({});
    setListing(null);
  };
  const say = (text: string, action: Offer | null = null) => {
    setToast(text);
    setOffer(action);
  };
  const failed = (e: unknown) => {
    if (e instanceof LoadError && e.message === "limit" && e.reset) say(t.limitAt.replace("{time}", e.reset.toLocaleTimeString(lang, { hour: "2-digit", minute: "2-digit" })));
    else say(e instanceof LoadError ? (t as unknown as Record<string, string>)[e.message] ?? t.failed : t.failed);
  };

  // refresh: only the figures. open: a typed address, which brings back the edits made to it before, or
  // else what GitHub has. refill: what GitHub has, over the edits.
  const load = async (login: string, how: Opening) => {
    const name = login.trim().replace(/^@/, "").replace(/^https?:\/\/github\.com\//, "").split("/")[0];
    if (!name) return;
    const id = ++run.current;
    setLoading(true);
    try {
      const r = await loadProfile(name);
      if (id !== run.current) return;
      if (r.stale) say(t.stale);
      const now = configRef.current;
      const to = saveKey("profile", name);
      const same = to === keyOf(now);
      if (!same) clearView();
      setData(r.data);
      setExact(!!r.exact);
      setAvatar(r.avatar);
      setInput(name);
      const kept = how === "open" ? getSave(to) : null;
      if (how === "refresh") return setConfig((c) => ({ ...c, login: name, kind: r.kind }));
      if (kept) {
        if (!same) setConfig(migrate({ ...kept.config, login: name, kind: r.kind }, lang));
        return say(t.savesBack.replace("{name}", name), { label: t.refill, run: () => load(name, "refill") });
      }
      const back: Offer | null = how === "refill" ? { label: t.undo, run: () => setConfig(now) } : null;
      const base: Config = { ...(same || isDemoOf(now) ? now : defaults(name, lang)), login: name, kind: r.kind, mode: "profile" };
      setConfig(base);
      const found = await existingProfile(name, r.kind === "org");
      if (id !== run.current) return;
      const parts = found.readme ? readProfileReadme(found.readme) : {};
      if (found.saved) {
        setConfig(migrate({ ...found.saved, login: name, kind: r.kind, mode: "profile" }, lang));
        say(t.openedExisting, back);
      } else if (Object.keys(parts).length) {
        setConfig((c) => applyProfileParts(c, parts));
        say(t.filledExisting, back);
      }
    } catch (e) {
      if (id === run.current) failed(e);
    } finally {
      if (id === run.current) setLoading(false);
    }
  };

  const loadRepository = async (address: string, how: Opening, hidden = secret) => {
    if (!address.trim()) return;
    const id = ++run.current;
    setLoading(true);
    try {
      const pass = hidden ? readToken : "";
      const r = await loadRepo(address, how === "refill", pass);
      if (id !== run.current) return;
      if (r.stale) say(t.stale);
      const now = configRef.current;
      const name = `${r.facts.owner}/${r.facts.name}`;
      const to = saveKey("repo", name);
      const same = to === keyOf(now);
      if (!same && how !== "refresh") clearView();
      setPrivate(to, hidden);
      setListing({ dirs: r.facts.dirs, files: r.facts.files });
      setData(r.data);
      setExact(false);
      setAvatar(r.avatar);
      factsRef.current = { owner: r.facts.owner, name: r.facts.name, branch: r.facts.branch };
      setInput(name);
      if (how === "refresh") return setConfig((c) => ({ ...c, login: r.facts.owner, repoName: r.facts.name }));
      const kept = how === "open" ? getSave(to) : null;
      if (kept) {
        if (!same) setConfig(migrate({ ...kept.config, login: r.facts.owner, repoName: r.facts.name }, lang, "repo"));
        return say(t.savesBack.replace("{name}", name), { label: t.refill, run: () => loadRepository(name, "refill", hidden) });
      }
      const next = applyRepo(same || isDemoOf(now) ? now : repoDefaults(r.facts.owner, r.facts.name, lang), r.facts, lang);
      setConfig(next);
      say(r.facts.saved ? t.openedExisting : t.repoFilled, how === "refill" ? { label: t.undo, run: () => setConfig(now) } : null);
      // Path shots and an empty automatic tree are resolved after the cards exist; the setup keeps the paths.
      if (shotPaths(next).length) fetchShotImages(next, r.facts, pass).then((images) => id === run.current && setShotImages((m) => ({ ...m, ...images }))).catch(() => {});
      if (followsTree(next)) {
        fetchTree(r.facts.owner, r.facts.name, r.facts.branch, pass || undefined)
          .then((text) => text && setConfig((c) => (keyOf(c) === to ? withTree(c, text) : c)))
          .catch(() => {});
      }
    } catch (e) {
      if (id !== run.current) return;
      // GitHub answers the same for a repository that is private and one that is not there.
      if (!hidden && e instanceof LoadError && e.message === "notFoundRepo") say(t.maybePrivate, { label: t.modePrivate, run: () => { setSecret(true); setTokenOpen(true); } });
      else failed(e);
    } finally {
      if (id === run.current) setLoading(false);
    }
  };

  const openSetup = (next: Config, hidden = isPrivate(keyOf(next))) => {
    run.current++;
    setSecret(hidden);
    setTokenOpen(hidden && !readToken);
    setLoading(false);
    clearView();
    setToast(null);
    factsRef.current = null;
    setConfig(next);
    setData(next.mode === "repo" ? DEMO_REPO : DEMO);
    setAvatar(next.mode !== "repo" && next.login === DEMO_LOGIN ? DEMO_AVATAR : null);
    setExact(false);
    setInput(isDemoOf(next) ? "" : addressOf(next));
    if (!isDemoOf(next)) next.mode === "repo" ? loadRepository(addressOf(next), "refresh", hidden) : load(next.login, "refresh");
  };
  const openSave = (s: Save) => {
    // A setup that was set aside goes back to its place; the one there now takes its own.
    if (s.copy) {
      const own = s.key.slice(0, -1);
      if (getSave(own)) setAside(own);
      else dropSave(s.key);
    }
    openSetup(migrate(s.config, lang, s.config.mode === "repo" ? "repo" : "profile"));
  };
  const forget = (s: Save) => {
    if (!confirm(t.savesForgetConfirm.replace("{name}", addressOf(s.config)))) return false;
    dropSave(s.key);
    return true;
  };
  const refill = () => (mode === "repo" ? loadRepository(`${config.login}/${config.repoName}`, "refill") : load(config.login, "refill"));

  // Roadmap cards: the files are read when a card asks for them, and again when their names change.
  const todoWants = useMemo(() => JSON.stringify(allSections(config, "list").map((x) => x.data as ListData).filter((x) => x.source === "todo").map((x) => x.files ?? "")), [config.cards]);
  useEffect(() => {
    if (mode !== "repo" || todoWants === "[]") return;
    let live = true;
    setTodoBusy(true);
    const id = setTimeout(async () => {
      const c = configRef.current;
      // HEAD is the default branch, whatever its name.
      const from = { owner: c.login, name: c.repoName ?? "", branch: factsRef.current?.branch ?? "HEAD" };
      const files = await readTodos(c, (path) => (isDemoOf(c) ? (path === "TODO.md" ? DEMO_TODO : null) : fetchText(from, path, token).catch(() => null)));
      if (!live) return;
      setTodos({ key, files });
      setTodoBusy(false);
    }, 400);
    return () => {
      live = false;
      clearTimeout(id);
      setTodoBusy(false);
    };
  }, [mode, key, todoWants, todoTick, token]);
  useEffect(() => {
    if (todos.files.size) setConfig((c) => (keyOf(c) === todos.key ? putTodos(c, todos.files) : c));
  }, [todos, config.cards]);

  const linkWants = useMemo(() => linkedKeys(config).join("\n"), [config.cards]);
  useEffect(() => {
    if (!linkWants) return;
    let live = true;
    fetchLinked(linkWants.split("\n")).then((found) => live && setLinked((x) => ({ ...x, ...found }))).catch(() => {});
    return () => {
      live = false;
    };
  }, [linkWants]);

  const shotWants = useMemo(() => shotPaths(config).join("\n"), [config.cards]);
  // A saved setup with path shots gets its pictures fetched once the config is there. The paths of a
  // profile are those of the repository its README is in.
  useEffect(() => {
    if (isDemo) return;
    const c = configRef.current;
    if (!shotPaths(c).length) return;
    let live = true;
    const f = mode === "repo" ? (factsRef.current ?? { owner: c.login, name: c.repoName ?? "", branch: "HEAD" }) : { owner: c.login, name: PROFILE_REPO(c.login, c.kind === "org"), branch: "HEAD" };
    fetchShotImages(c, f, token)
      .then((images) => {
        if (live && Object.keys(images).length) setShotImages((m) => ({ ...m, ...images }));
      })
      .catch(() => {});
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, isDemo, config.login, config.repoName, token, shotWants]);

  const switchMode = (next: View) => {
    if (next !== view) openSetup(lastSetup(next, lang), next === "private");
    else if (next === "private") setTokenOpen((v) => !v);
  };

  const submit = () => (mode === "repo" ? loadRepository(input, "open") : load(input, "open"));

  useEffect(() => {
    if (!isDemo && !from) mode === "repo" ? loadRepository(`${config.login}/${config.repoName}`, "refresh") : load(config.login, "refresh");
    if (shared) {
      setToast(t.shared);
      history.replaceState(null, "", location.pathname + location.search);
    }
  }, []);

  const previewRef = useRef(previewing);
  previewRef.current = previewing;
  const modeBox = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!tokenOpen && !modeOpen) return;
    const away = (e: PointerEvent) => {
      if (!modeBox.current?.contains(e.target as Node)) {
        setTokenOpen(false);
        setModeOpen(false);
      }
    };
    addEventListener("pointerdown", away);
    return () => removeEventListener("pointerdown", away);
  }, [tokenOpen, modeOpen]);

  const modeItems: { view: View | "bio"; icon: string; label: string; later?: string }[] = [
    { view: "profile", icon: "person", label: t.modeProfile },
    { view: "repo", icon: "book_2", label: t.modeRepo },
    { view: "private", icon: "lock", label: t.modePrivate },
    { view: "bio", icon: "link", label: t.modeBio, later: t.soon },
  ];
  const currentMode = modeItems.find((x) => x.view === view) ?? modeItems[0];

  const share = async () => {
    const url = `${location.origin}${location.pathname}#c=${encode(config)}`;
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      prompt(t.share, url);
    }
    setToast(t.copied);
  };

  const fromImage = async (f: File) => {
    const url = URL.createObjectURL(f);
    try {
      const img = new Image();
      img.src = url;
      await img.decode();
      const argb = await sourceColorFromImage(img);
      setConfig((c) => ({ ...c, seed: hexFromArgb(argb).toUpperCase(), seedFromAvatar: false }));
    } catch {
      setToast(t.failed);
    } finally {
      URL.revokeObjectURL(url);
    }
  };

  const leaveLanding = (next: Config) => {
    history.replaceState(null, "", location.pathname);
    setConfig(next);
    setInput("");
    setData(next.mode === "repo" ? DEMO_REPO : DEMO);
    setAvatar(next.mode !== "repo" && next.login === DEMO_LOGIN ? DEMO_AVATAR : null);
    setLanding(false);
    setTimeout(() => field.current?.focus(), 400);
  };

  useEffect(() => {
    if (!avatar) return setAvatarSeed(null);
    let live = true;
    const img = new Image();
    img.src = avatar;
    img.decode().then(() => sourceColorFromImage(img)).then((argb) => live && setAvatarSeed(hexFromArgb(argb).toUpperCase())).catch(() => live && setAvatarSeed(null));
    return () => {
      live = false;
    };
  }, [avatar]);

  useEffect(() => {
    if (avatarSeed && config.seedFromAvatar && config.seed !== avatarSeed) setConfig((c) => ({ ...c, seed: avatarSeed }));
  }, [avatarSeed, config.seedFromAvatar]);

  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        // One at a time, from the top.
        if (previewRef.current) return setPreviewing(false);
        setTokenOpen(false);
        setModeOpen(false);
        setDialog(false);
        setDrawer(false);
        setSheet(null);
      }
    };
    addEventListener("keydown", on);
    return () => removeEventListener("keydown", on);
  }, []);

  const switchLang = () => {
    const next: Lang = lang === "en" ? "ru" : "en";
    setConfig((c) => {
      const mk = (l: Lang) => (c.mode === "repo" ? repoDefaults(c.login, c.repoName ?? "", l) : defaults(c.login, l));
      const [from, to] = [mk(lang), mk(next)];
      // Profiles made before there were cards came with words of their own.
      if (c.mode !== "repo") for (const [list, l] of [[from, lang], [to, next]] as const) list.cards = [...(list.cards ?? []), ...(withDefaults({ version: 1, login: c.login, order: OLD_BLOCKS, hidden: [] } as unknown as Config, l).cards ?? [])];
      const words = retranslate(c, from, to);
      // Cards are matched by what they are, so the defaults still translate once cards were added or moved.
      const like = (n: number) => (list: Config, card: RepoCard) => {
        const same = (list.cards ?? []).filter((k) => k.type === card.type);
        const own = same.filter((k) => k.id === card.id);
        return own[n] ?? own[0] ?? same[0];
      };
      const swap = (card: RepoCard, n: number) => retranslate(card, like(n)(from, card), like(n)(to, card));
      return { ...words, cards: (c.cards ?? []).map((card) => swap(swap(card, 0), 1)) };
    });
    setLang(next);
  };

  const deferred = useDeferredValue(config);
  // Repository-path shots are fetched into preview pictures; the render uses the copy with them placed.
  const placed = useMemo(() => withShotImages(deferred, shotImages), [deferred, shotImages]);
  const renderConfig = useMemo(() => withSteps(placed, steps), [placed, steps]);
  // A picture of a moving gallery was pressed, so many seconds after it was drawn.
  const stepGallery = (uid: string, seconds: number) => {
    const cutAt = uid.lastIndexOf("-");
    const id = [...cardNames(renderConfig)].find(([, name]) => name === uid.slice(0, cutAt))?.[0];
    const card = renderConfig.cards?.find((k) => k.id === id);
    const n = Number(uid.slice(cutAt + 1));
    const part = n ? card?.parts?.[n - 1] : card;
    if (card && part) setSteps((x) => ({ ...x, [uid]: galleryStep(part.data as GalleryData, seconds, isHalf(card), renderConfig.motion) }));
  };
  const files = useMemo(() => render(renderConfig, data, store, avatar, [dark ? "dark" : "light"]), [renderConfig, data, avatar, dark, iconsTick]);
  const urls = useBlobUrls(files);
  const hots = useMemo(() => hotsOf(renderConfig, data), [renderConfig, data]);
  const src = (name: string) => urls[`assets/${name}-${dark ? "dark" : "light"}.svg`];
  const attr = (name: string, key: string) => Number(new RegExp(`${key}="([0-9.]+)"`).exec(files[`assets/${name}-${dark ? "dark" : "light"}.svg`] ?? "")?.[1] ?? 0);
  const width = (name: string) => attr(name, "width");
  const ratio = (name: string) => attr(name, "height") / (attr(name, "width") || 1);
  const body = useRef<HTMLDivElement>(null);
  const [k, setK] = useState(1);
  useEffect(() => {
    const el = body.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setK(e.contentRect.width / 840));
    ro.observe(el);
    return () => ro.disconnect();
  }, [landing, mode]);

  const repoCards = config.cards ?? [];
  const vars = useMemo(() => varsOf(deferred, data), [deferred, data]);
  const tags = useMemo(() => ({ vars, groups: tokenGroups(mode), lang, t }), [vars, mode, lang, t]);
  // The preview carries the finished words, like the README does.
  const shownConfig = useMemo(() => resolveConfig(deferred, vars), [deferred, vars]);
  const shownCards = (shownConfig.cards ?? []).filter((card) => !card.hidden);
  const activeCard = sheet?.startsWith("card:") ? sheet.slice(5) : null;

  const pick = (id: string) => {
    setAnchor(id);
    setSheet(`card:${id}`);
    setDrawer(false);
  };
  // A card that was just added is drawn a moment after it is picked, so this also waits for that.
  const drawn = shownCards.some((card) => card.id === activeCard);
  useEffect(() => {
    if (!drawn) return;
    const id = setTimeout(() => document.querySelector(`[data-card="${activeCard}"]`)?.scrollIntoView({ block: "nearest", behavior: "smooth" }), 80);
    return () => clearTimeout(id);
  }, [activeCard, drawn]);

  const toggleCard = (id: string) => setConfig((c) => ({ ...c, cards: (c.cards ?? []).map((k) => (k.id === id ? { ...k, hidden: !k.hidden } : k)) }));
  const orderCards = (ids: string[]) =>
    setConfig((c) => {
      const byId = new Map((c.cards ?? []).map((k) => [k.id, k]));
      return { ...c, cards: ids.map((id) => byId.get(id)).filter((k): k is RepoCard => !!k) };
    });
  // Puts a card, new or already there, next to another one. Without a target it goes to the end.
  const placeCard = (card: RepoCard, at: { id: string; after: boolean } | null) =>
    setConfig((c) => {
      const rest = (c.cards ?? []).filter((k) => k.id !== card.id);
      const own = (c.cards ?? []).find((k) => k.id === card.id) ?? card;
      const n = at ? rest.findIndex((k) => k.id === at.id) : -1;
      const to = n < 0 ? rest.length : n + (at!.after ? 1 : 0);
      return { ...c, cards: [...rest.slice(0, to), own, ...rest.slice(to)] };
    });
  const moveCard = (id: string, by: -1 | 1) => {
    const list = repoCards.filter((k) => !k.hidden);
    const next = list[list.findIndex((k) => k.id === id) + by];
    const card = list.find((k) => k.id === id);
    if (card && next) placeCard(card, { id: next.id, after: by > 0 });
  };
  const addCard = (card: RepoCard, at?: { id: string; after: boolean }) => {
    placeCard(card, at ?? (anchor ? { id: anchor, after: true } : null));
    pick(card.id);
    if (card.type === "tree") void fetchTreeForSheet(card.id);
  };
  const duplicateCard = (id: string) => {
    const card = repoCards.find((k) => k.id === id);
    if (card) addCard(duplicate(card), { id, after: true });
  };
  const removeCard = (id: string) => {
    say(t.removed, { label: t.undo, run: () => setConfig(config) });
    setConfig((c) => ({ ...c, cards: (c.cards ?? []).filter((k) => k.id !== id) }));
    if (anchor === id) setAnchor(null);
    if (activeCard === id) setSheet(null);
  };
  const addAfter = (id: string) => {
    setAnchor(id);
    setTab("add");
    setDrawer(true);
  };
  const startDrag = (e: Press, card: RepoCard) =>
    dragCard(e, card, setDrag, (at) => {
      if (repoCards.some((k) => k.id === card.id)) placeCard(card, at);
      else addCard(card, at);
    });

  // The architecture card's "fetch from repository": read the current tree and put it in the card.
  const fetchTreeForSheet = useCallback(
    async (sectionId: string) => {
      const f = factsRef.current;
      if (!f) return;
      setTreeBusy(true);
      try {
        const tree = await fetchTree(f.owner, f.name, f.branch, token || undefined);
        const put = <T extends { id: string; data: RepoCard["data"] }>(x: T): T => (x.id === sectionId ? { ...x, data: { ...(x.data as TreeData), tree } } : x);
        if (tree) setConfig((c) => keyOf(c) !== key ? c : ({ ...c, cards: (c.cards ?? []).map((k) => ({ ...put(k), ...(k.parts ? { parts: k.parts.map(put) } : {}) })) }));
      } catch {
        setToast(t.failed);
      } finally {
        setTreeBusy(false);
      }
    },
    [token, t, key],
  );

  const download = async () => {
    if (isDemo) {
      setToast(mode === "repo" ? t.needRepo : t.needLogin);
      field.current?.focus();
      return;
    }
    setDialog(true);
  };

  const reset = () => {
    if (!confirm(t.resetConfirm)) return;
    if (isDemoOf(config)) return setConfig(demoConfig(mode, lang));
    setConfig(mode === "repo" ? repoDefaults(config.login, config.repoName ?? "", lang) : defaults(config.login, lang));
  };

  const sheetCard = sheet?.startsWith("card:") ? repoCards.find((k) => `card:${k.id}` === sheet) : undefined;
  const sheetTitle = sheetCard ? t.cardTypes[sheetCard.type] : sheet === "text" ? t.textReadme : t.style;

  if (landing && from) {
    return (
      <div className="app">
        <Backdrop />
        <Landing
          login={from}
          t={t}
          dark={dark}
          lang={lang}
          onRemix={(theirs) => {
            leaveLanding(remixFrom(theirs, lang, DEMO_LOGIN));
            setToast(t.remixed);
          }}
          onScratch={() => leaveLanding(defaults(DEMO_LOGIN, lang))}
        />
      </div>
    );
  }

  return (
    <TagContext.Provider value={tags}>
    <div className={`app${wide && sheet ? " editing" : ""}`}>
      <Backdrop />
      <header className="topbar">
        <div className="topbar-left">
          <Logo />
          <div className="mode-wrap" ref={modeBox}>
            <motion.button
              type="button"
              className="mode-toggle"
              aria-haspopup="menu"
              aria-expanded={modeOpen}
              aria-label={t.modeMenu}
              whileTap={{ scale: 0.96 }}
              transition={bouncy}
              onClick={() => {
                setModeOpen((v) => !v);
                setTokenOpen(false);
              }}
            >
              <Glyph name={currentMode.icon} size={20} />
              <span>{currentMode.label}</span>
              <motion.span className="mode-caret" animate={{ rotate: modeOpen ? 180 : 0 }} transition={bouncy}>
                <Glyph name="keyboard_arrow_down" size={20} />
              </motion.span>
            </motion.button>
            <AnimatePresence>
              {modeOpen && (
                <motion.div
                  className="mode-menu"
                  role="menu"
                  aria-label={t.modeMenu}
                  initial={{ opacity: 0, scale: 0.86, y: -8 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.9, y: -6 }}
                  transition={spring}
                >
                  {modeItems.map((item) => (
                    <motion.button
                      key={item.view}
                      type="button"
                      role="menuitemradio"
                      aria-checked={view === item.view}
                      disabled={!!item.later}
                      className={`mode-item${view === item.view ? " on" : ""}`}
                      whileTap={item.later ? undefined : { scale: 0.97 }}
                      onClick={() => {
                        setModeOpen(false);
                        if (item.view !== "bio") switchMode(item.view);
                      }}
                    >
                      <Glyph name={item.icon} size={20} />
                      <span>{item.label}</span>
                      {item.later ? <small>{item.later}</small> : view === item.view && <span className="mode-check"><Glyph name="check" size={18} /></span>}
                    </motion.button>
                  ))}
                </motion.div>
              )}
            </AnimatePresence>
            <AnimatePresence>
              {tokenOpen && view === "private" && (
                <motion.form
                  className="token-pop"
                  initial={{ opacity: 0, y: -6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={spring}
                  onSubmit={(e) => {
                    e.preventDefault();
                    setTokenOpen(false);
                    if (input.trim()) loadRepository(input, "open");
                    else field.current?.focus();
                  }}
                >
                  <span className="field-label">{t.privateRepo}</span>
                  <input
                    type="password"
                    value={readToken}
                    placeholder="github_pat_..."
                    spellCheck={false}
                    autoComplete="off"
                    aria-label={t.privateRepo}
                    onChange={(e) => saveToken(e.target.value.trim(), remember)}
                  />
                  <p className="note">{t.tokenHint}</p>
                  <Switch label={t.rememberToken} value={remember} onChange={(keep) => saveToken(readToken, keep)} />
                  <div className="inline">
                    <Button onClick={() => { setTokenOpen(false); input.trim() ? loadRepository(input, "open") : field.current?.focus(); }} disabled={!readToken}>{input.trim() ? t.load : t.tokenDone}</Button>
                    {readToken && <Button kind="text" icon="delete" onClick={() => saveToken("", remember)}>{t.forgetToken}</Button>}
                  </div>
                </motion.form>
              )}
            </AnimatePresence>
          </div>
        </div>
        <div className="topbar-mid">
          <form
            className="login"
            onSubmit={(e) => {
              e.preventDefault();
              submit();
            }}
          >
            <Glyph name="brand:github" size={22} />
            <input ref={field} value={input} onChange={(e) => setInput(e.target.value)} placeholder={mode === "repo" ? t.loginRepo : t.login} spellCheck={false} autoCapitalize="off" aria-label={mode === "repo" ? t.loginRepo : t.login} />
            <SavedMenu read={() => listSaves().filter((x) => !isDemoOf(x.config))} current={key} onOpen={openSave} onForget={forget} onRefill={isDemo ? undefined : refill} t={t} lang={lang} />
            <AnimatePresence mode="wait" initial={false}>
              {loading ? (
                <motion.span key="l" className="login-state" initial={{ scale: 0 }} animate={{ scale: 1 }} exit={{ scale: 0 }} transition={bouncy}>
                  <Loader />
                </motion.span>
              ) : (
                <motion.button key="b" type="submit" className="login-go" initial={{ scale: 0 }} animate={{ scale: 1 }} exit={{ scale: 0 }} transition={bouncy} whileTap={{ scale: 0.85 }} aria-label={t.load}>
                  <Glyph name="arrow_outward" size={20} />
                </motion.button>
              )}
            </AnimatePresence>
          </form>
        </div>
        <div className="actions">
          <IconButton icon="share" title={t.share} onClick={share} />
          <IconButton icon="palette" title={t.style} onClick={() => setSheet(sheet === "style" ? null : "style")} active={sheet === "style"} />
          <IconButton icon="article" title={t.textReadme} onClick={() => setSheet(sheet === "text" ? null : "text")} active={sheet === "text"} />
          <motion.button type="button" className="lang-btn" onClick={switchLang} whileTap={{ scale: 0.85 }} transition={bouncy} title={t.language}>
            <AnimatePresence mode="popLayout" initial={false}>
              <motion.span key={lang} initial={{ y: 14, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: -14, opacity: 0 }} transition={spring}>
                {lang.toUpperCase()}
              </motion.span>
            </AnimatePresence>
          </motion.button>
          <IconButton
            icon={theme === "dark" ? "dark_mode" : theme === "light" ? "light_mode" : "contrast"}
            title={`${t.theme}: ${t[theme]}`}
            onClick={() => setTheme(theme === "system" ? (dark ? "light" : "dark") : theme === "dark" ? "light" : "system")}
          />
          <Button kind="tonal" icon="visibility" title={t.previewTitle} onClick={() => setPreviewing(true)}>{t.preview}</Button>
          <Button icon="download" onClick={download}>{t.download}</Button>
        </div>
      </header>

      <main className="stage">
        <div className="workspace">
          {!wide && drawer && <div className="scrim side-scrim" onClick={() => setDrawer(false)} />}
          <nav className={`side-wrap${drawer ? " open" : ""}`} aria-label={t.sideCards}>
            <Sidebar
              t={t}
              tab={tab}
              onTab={setTab}
              outline={<Outline items={cardItems(repoCards, t, vars)} active={activeCard} t={t} onPick={pick} onOrder={orderCards} onToggle={toggleCard} onDuplicate={duplicateCard} onRemove={removeCard} />}
              library={<Library config={deferred} data={data} dark={dark} lang={lang} t={t} onAdd={(card) => addCard(card)} onDrag={(e, preset) => e.pointerType === "mouse" && startDrag(e, fromPreset(preset, lang, mode))} />}
            />
          </nav>
        <div className="stage-inner">
          <AnimatePresence initial={false}>
            {(isDemo || data !== demoData) && (
              <motion.div key={isDemo ? "demo" : "live"} className="banner" initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={spring}>
                <Glyph name="info" size={20} />
                <span>{isDemo ? (mode === "repo" ? t.demoRepo : t.demo) : mode === "repo" ? t.previewRepo : exact ? t.previewExact : t.previewNote}</span>
              </motion.div>
            )}
          </AnimatePresence>

          <div className={`paper${dark ? " dark" : ""}`}>
            <div className="paper-head">
              <Glyph name="book_2" size={16} />
              <span>{mode === "repo" ? `${config.login}/${config.repoName} / README.md` : `${config.login} / ${config.kind === "org" ? "profile/README.md" : "README.md"}`}</span>
            </div>
              <div ref={body} className="paper-body repo-body-grid" data-canvas>
                {shownCards.map((card, n) => (
                  <CardBlock
                    key={card.id}
                    card={card}
                    t={t}
                    active={activeCard === card.id}
                    empty={!cardFilled(card, data)}
                    drag={drag}
                    first={n === 0}
                    last={n === shownCards.length - 1}
                    onEdit={() => pick(card.id)}
                    onHide={() => toggleCard(card.id)}
                    onMove={(by) => moveCard(card.id, by)}
                    onAdd={() => addAfter(card.id)}
                    onGrip={(e) => startDrag(e, card)}
                  >
                    <CardView t={t} onStep={stepGallery} hot={hots.get(card.id)} card={card} config={shownConfig} src={src} size={(n) => width(n) * Math.min(1, k)} fill={(n) => width(n) * k} ratio={ratio} />
                  </CardBlock>
                ))}
                {!shownCards.length && <p className="note">{t.libraryNone}</p>}
              </div>
            <div className="credit">
              <img draggable={false} src={src("credit")} alt="Made with Expressive Readme" style={{ width: width("credit") * Math.min(1, k), height: width("credit") * Math.min(1, k) * ratio("credit") }} />
            </div>
            <button type="button" className="text-readme" onClick={() => setSheet("text")}>
              <Glyph name="chevron_right" size={16} />
              {t.textReadme}
            </button>
          </div>

          <button type="button" className="add-last" onClick={() => { setAnchor(shownCards[shownCards.length - 1]?.id ?? null); setTab("add"); setDrawer(true); }}>
            <Glyph name="add" size={20} />
            {t.addCard}
          </button>
        </div>
        </div>
      </main>

      {!wide && !sheet && !drawer && (
        <div className="side-fab">
          <Button icon="view_agenda" onClick={() => setDrawer(!drawer)}>{t.sideCards}</Button>
        </div>
      )}

      {drag && (
        <div className="drag-ghost" style={{ left: drag.x, top: drag.y }}>
          <Glyph name={CARDS[drag.card.type].icon} size={20} />
          {t.cardTypes[drag.card.type]}
        </div>
      )}

      <AnimatePresence>
        {sheet && (
          <Sheet key="sheet" wide={wide} title={sheetTitle} onClose={() => setSheet(null)} t={t}>
            <SheetBody key={sheet} id={sheet} c={config} set={set} t={t} d={data} avatarSeed={avatarSeed} onReset={reset} onImage={fromImage} shots={shotImages} treeBusy={treeBusy} todos={todos.files} todoBusy={todoBusy} onReadTodos={() => setTodoTick((n) => n + 1)} onFetchTree={fetchTreeForSheet} onRemove={() => activeCard && removeCard(activeCard)} />
          </Sheet>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {previewing && <RepoPreview config={placed} data={data} avatar={avatar} listing={isDemo ? DEMO_LISTING : listing} secret={secret} dark={dark} onClose={() => setPreviewing(false)} t={t} />}
      </AnimatePresence>

      <AnimatePresence>
        {dialog && (
          <GetDialog
            t={t}
            config={config}
            data={data}
            avatar={avatar}
            onLogin={(login) => {
              setAside(saveKey("profile", login));
              setConfig((c) => ({ ...c, login, kind: "user" }));
            }}
            mode={mode}
            onClose={() => setDialog(false)}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {toast && (
          <motion.div className="toast" role="status" initial={{ y: 80, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 80, opacity: 0 }} transition={bouncy}>
            {toast}
            {offer && (
              <button type="button" className="toast-undo" onClick={() => { setOffer(null); setToast(null); offer.run(); }}>{offer.label}</button>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
    </TagContext.Provider>
  );
}

// Parts
function Logo() {
  const shape = useCycle(CYCLE, 2600);
  return (
    <div className="logo">
      <motion.span className="logo-mark" whileHover={{ rotate: 90, scale: 1.1 }} transition={bouncy}>
        <Morph shape={shape} size={34} />
      </motion.span>
      <span className="logo-text">Expressive Readme</span>
    </div>
  );
}

function Loader() {
  const shape = useCycle(CYCLE, 520);
  return <Morph shape={shape} size={26} spin className="loader" />;
}

function Backdrop() {
  const a = useCycle(CYCLE, 5200);
  const b = useCycle([...CYCLE].reverse(), 6100);
  return (
    <div className="backdrop" aria-hidden="true">
      <Morph shape={a} size={620} className="bd bd-a" />
      <Morph shape={b} size={420} className="bd bd-b" />
    </div>
  );
}

// Dragging a card, from the canvas or out of the library. The drop place is the nearest card in the
// preview; two half cards are told apart left and right, everything else above and below.
interface Drag {
  card: RepoCard;
  x: number;
  y: number;
  at: { id: string; after: boolean; across: boolean } | null;
}

const isHalf = (card: RepoCard) => card.look?.width === "half" && !!CARDS[card.type].section;

function dragCard(e: Press, card: RepoCard, show: (d: Drag | null) => void, drop: (at: { id: string; after: boolean }) => void) {
  if (e.button !== 0) return;
  const from = { x: e.clientX, y: e.clientY };
  let last: Drag | null = null;
  let frame = 0;

  const find = (x: number, y: number): Drag["at"] => {
    const canvas = document.querySelector("[data-canvas]");
    const area = canvas?.getBoundingClientRect();
    if (!canvas || !area || x < area.left || x > area.right) return null;
    let best: Drag["at"] = null;
    let near = Infinity;
    for (const el of canvas.querySelectorAll<HTMLElement>("[data-card]")) {
      const r = el.getBoundingClientRect();
      const away = Math.hypot(Math.max(r.left - x, 0, x - r.right), Math.max(r.top - y, 0, y - r.bottom));
      if (away >= near) continue;
      near = away;
      const across = isHalf(card) && el.dataset.half === "true";
      best = el.dataset.card === card.id ? null : { id: el.dataset.card!, across, after: across ? x > r.left + r.width / 2 : y > r.top + r.height / 2 };
    }
    return best;
  };

  // Near the top or bottom edge the page scrolls along.
  const scroll = () => {
    if (last) {
      const by = last.y < 130 ? -14 : last.y > innerHeight - 70 ? 14 : 0;
      if (by) {
        scrollBy(0, by);
        last = { ...last, at: find(last.x, last.y) };
        show(last);
      }
    }
    frame = requestAnimationFrame(scroll);
  };
  const move = (ev: PointerEvent) => {
    if (!last && Math.hypot(ev.clientX - from.x, ev.clientY - from.y) < 6) return;
    if (!last) frame = requestAnimationFrame(scroll);
    ev.preventDefault();
    last = { card, x: ev.clientX, y: ev.clientY, at: find(ev.clientX, ev.clientY) };
    show(last);
  };
  const stop = () => {
    cancelAnimationFrame(frame);
    removeEventListener("pointermove", move);
    removeEventListener("pointerup", up);
    removeEventListener("pointercancel", stop);
    removeEventListener("keydown", key, true);
    if (last) {
      // The release also counts as a click on whatever is under it; that one is not meant.
      const eat = (ev: Event) => {
        ev.stopPropagation();
        ev.preventDefault();
      };
      addEventListener("click", eat, { capture: true, once: true });
      setTimeout(() => removeEventListener("click", eat, true), 0);
    }
    last = null;
    show(null);
  };
  const up = () => {
    const at = last?.at;
    stop();
    if (at) drop({ id: at.id, after: at.after });
  };
  const key = (ev: KeyboardEvent) => {
    if (ev.key !== "Escape") return;
    ev.stopPropagation();
    stop();
  };
  addEventListener("pointermove", move);
  addEventListener("pointerup", up);
  addEventListener("pointercancel", stop);
  addEventListener("keydown", key, true);
}

// A card in the preview, with its tools.
function CardBlock({ card, t, children, active, empty, drag, first, last, onEdit, onHide, onMove, onAdd, onGrip }: {
  card: RepoCard; t: Dict; children: ReactNode; active: boolean; empty: boolean; drag: Drag | null; first: boolean; last: boolean;
  onEdit: () => void; onHide: () => void; onMove: (by: -1 | 1) => void; onAdd: () => void; onGrip: (e: Press) => void;
}) {
  const half = isHalf(card) && !empty;
  const at = drag?.at?.id === card.id ? drag.at : null;
  const drop = at ? ` drop-${at.across ? (at.after ? "right" : "left") : at.after ? "below" : "above"}` : "";
  return (
    <motion.div
      layout="position"
      data-card={card.id}
      data-half={half}
      className={`block editable${active ? " active" : ""}${half ? " half" : ""}${drag?.card.id === card.id ? " dragged" : ""}${drop}`}
      initial={{ opacity: 0, scale: 0.96 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={spring}
      onClick={onEdit}
    >
      {children}
      {empty && (
        <span className="block-empty">
          <Glyph name="info" size={18} />
          {t.cardEmpty.replace("{card}", t.cardTypes[card.type])}
        </span>
      )}
      <div className="block-tools" onClick={(e) => e.stopPropagation()}>
        <span className="tool grip" onPointerDown={(e) => { e.preventDefault(); onGrip(e); }} title={t.move}>
          <Glyph name="drag_indicator" size={20} />
        </span>
        {!first && <IconButton icon="arrow_upward" title={t.moveUp} onClick={() => onMove(-1)} />}
        {!last && <IconButton icon="arrow_downward" title={t.moveDown} onClick={() => onMove(1)} />}
        <IconButton icon="library_add" title={t.addBelow} onClick={onAdd} />
        <IconButton icon="visibility_off" title={t.hide} onClick={onHide} />
      </div>
    </motion.div>
  );
}

interface Areas {
  w: number;
  h: number;
  hot: Hot[];
}

// A drawn card with the areas that lead somewhere in the README. A click still opens the editor; with
// Ctrl or Cmd it follows the link. Copy buttons copy and galleries step right here.
type OnStep = (uid: string, seconds: number) => void;

function Picture({ src, alt, ratio, hot, onStep, t }: { src: string; alt: string; ratio: number; hot?: Areas; onStep: OnStep; t: Dict }) {
  const drawn = useRef(performance.now());
  const [done, setDone] = useState(-1);
  useEffect(() => {
    if (done < 0) return;
    const id = setTimeout(() => setDone(-1), 1600);
    return () => clearTimeout(id);
  }, [done]);
  return (
    <div className="picture">
      <img draggable={false} className="full" onLoad={() => { drawn.current = performance.now(); }} src={src} alt={alt} style={{ aspectRatio: 1 / (ratio || 1) }} />
      {hot?.hot.map((x, n) => {
        const at = { "--x": x.x / hot.w, "--y": x.y / hot.h, "--w": x.w / hot.w, "--h": x.h / hot.h } as CSSProperties;
        if (x.copy !== undefined) {
          return (
            <button key={n} type="button" className={`hot copy${done === n ? " done" : ""}`} style={at} title={done === n ? t.codeCopied : t.copyCode} aria-label={t.copyCode}
              onClick={(e) => { e.stopPropagation(); navigator.clipboard?.writeText(x.copy!).then(() => setDone(n)).catch(() => {}); }}
            >
              {done === n && <Glyph name="check" size={20} />}
            </button>
          );
        }
        const out = /^(https?:|mailto:)/i.test(x.url);
        if (x.step) {
          return (
            <button key={n} type="button" className="hot still" style={at} title={out ? x.url : t.pictureNext} aria-label={t.pictureNext}
              onClick={(e) => {
                e.stopPropagation();
                if (out && (e.ctrlKey || e.metaKey)) open(x.url, "_blank", "noopener");
                else onStep(x.pic!, (performance.now() - drawn.current) / 1000);
              }}
            />
          );
        }
        if (!out) return null;
        return <a key={n} className="hot" style={at} href={x.url} target="_blank" rel="noreferrer" title={x.url} draggable={false} onClick={(e) => (e.ctrlKey || e.metaKey ? e.stopPropagation() : e.preventDefault())} aria-label={x.alt || x.url} />;
      })}
    </div>
  );
}

function CardView({ card, config, src, size, fill, ratio, hot, onStep, t }: { card: RepoCard; onStep: OnStep; hot?: Areas; config: Config; src: (n: string) => string; size: (n: string) => number; fill: (n: string) => number; ratio: (n: string) => number; t: Dict }) {
  const name = cardNames(config).get(card.id) ?? card.type;
  if (card.type === "socials" || card.type === "buttons") return <LinkRow prefix={rowPrefix(name)} count={(card.data as Config["socials"]).items.length} src={src} size={size} fill={fill} ratio={ratio} />;
  return (
    <>
      <Picture src={src(name)} alt={card.title ?? card.type} ratio={ratio(name)} hot={hot} onStep={onStep} t={t} />
      {codeUnder(card).map((x, n) => <CodeBlock key={n} code={x.text} t={t} />)}
    </>
  );
}

// GitHub's own code block, which brings its copy button along.
function CodeBlock({ code, t }: { code: string; t: Dict }) {
  const [done, setDone] = useState(false);
  return (
    <div className="code-block" onClick={(e) => e.stopPropagation()}>
      <pre>{code}</pre>
      <IconButton
        icon={done ? "check" : "content_copy"}
        title={done ? t.codeCopied : t.copyCode}
        onClick={() => navigator.clipboard?.writeText(code).then(() => { setDone(true); setTimeout(() => setDone(false), 1600); }).catch(() => {})}
      />
    </div>
  );
}

function LinkRow({ prefix, count, src, size, fill, ratio }: { prefix: string; count: number; src: (n: string) => string; size: (n: string) => number; fill: (n: string) => number; ratio: (n: string) => number }) {
  const card = !!src(`${prefix}-l`);
  const names = Array.from({ length: count }, (_, i) => `${prefix}-${i + 1}`);
  if (card) names.unshift(`${prefix}-l`), names.push(`${prefix}-r`);
  return (
    <div className={`buttons${card ? " row-card" : ""}`}>
      {names.map((n) => (
        <img draggable={false} key={n} src={src(n)} alt="" style={{ width: card ? fill(n) : size(n), height: (card ? fill(n) : size(n)) * ratio(n) }} />
      ))}
    </div>
  );
}

function Sheet({ title, children, onClose, wide, t }: { title: string; children: ReactNode; onClose: () => void; wide: boolean; t: Dict }) {
  const from = wide ? { x: 480, opacity: 0.4 } : { y: "100%" };
  return (
    <>
      {!wide && <motion.div className="scrim sheet-scrim" onClick={onClose} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} />}
      <motion.aside className={`sheet${wide ? " side" : " bottom"}`} initial={from} animate={{ x: 0, y: 0, opacity: 1 }} exit={from} transition={spring}>
        <div className="sheet-head">
          <AnimatePresence mode="popLayout" initial={false}>
            <motion.h2 key={title} initial={{ y: 16, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: -16, opacity: 0 }} transition={spring}>
              {title}
            </motion.h2>
          </AnimatePresence>
          <IconButton icon="close" title={t.close} onClick={onClose} />
        </div>
        <div className="sheet-body">{children}</div>
      </motion.aside>
    </>
  );
}

// How the daily update gets past the rules: with a deploy key, or as pull requests.
type Way = "key" | "pulls";
type Phase = "choose" | "zip" | "code" | "confirm" | "check" | "rules" | "work" | "done" | "error";

function GetDialog({ t, config, data, avatar, onLogin, onClose, mode }: { t: Dict; config: Config; data: Data; avatar: string | null; onLogin: (l: string) => void; onClose: () => void; mode: Mode }) {
  const [phase, setPhase] = useState<Phase>("choose");
  const [code, setCode] = useState<DeviceCode | null>(null);
  const [step, setStep] = useState(0);
  const [error, setError] = useState("");
  const [login, setLogin] = useState(config.login);
  // What the rules of the repository say about the daily update, and what was picked to get past them.
  const [updates, setUpdates] = useState<Updates | null>(null);
  const [way, setWay] = useState<Way | null>(null);
  const [pull, setPull] = useState<string | null>(null);
  const [byHand, setByHand] = useState(false);
  const token = useRef("");
  const abort = useRef(new AbortController());
  useEffect(() => () => abort.current.abort(), []);

  const fail = (e: unknown) => {
    const key = e instanceof InstallError ? e.message : "auth";
    if (key === "cancel") return;
    setError((t.installErrors as Record<string, string>)[key] ?? t.installErrors.upload);
    setPhase("error");
  };

  const repo = mode === "repo";
  const org = !repo && config.kind === "org";
  const target = (who: string) => (repo ? config.repoName ?? who : PROFILE_REPO(who, org));
  const check = async (who: string) => {
    setPhase("check");
    const found = await checkUpdates(token.current, who, target(who));
    setUpdates(found);
    if (found.blocked && !found.ready) setPhase("rules");
    else await upload(who, null, found);
  };
  const upload = async (who: string, pick: Way | null, found: Updates | null = updates) => {
    setWay(pick);
    setStep(0);
    setByHand(false);
    setPhase("work");
    await loadRenderer();
    if (pick === "key" && found) await addDeployKey(token.current, who, target(who), found);
    if (pick === "pulls") setByHand(!(await allowPulls(token.current, who, target(who))));
    const first = pick ? 1 : 0;
    setStep(first);
    const c = { ...config, login: who };
    setPull(await install(token.current, who, profileFiles(c, data, avatar), (n) => setStep(first + n), target(who), org, !repo));
    setPhase("done");
  };

  const start = async () => {
    try {
      abort.current = new AbortController();
      const dc = await requestCode();
      setCode(dc);
      setPhase("code");
      navigator.clipboard?.writeText(dc.user_code).catch(() => {});
      token.current = await waitForToken(dc, abort.current.signal);
      const who = await whoami(token.current);
      // An organization is installed by one of its members, so the target stays the organization.
      // A repository belongs to its owner, whoever signs in.
      const owner = org || repo ? config.login : who;
      setLogin(owner);
      if (!org && !repo && who !== config.login) onLogin(who);

      if (await existingReadme(token.current, owner, target(owner), org, repo ? ".readme/readme.json" : "profile.json")) setPhase("confirm");
      else await check(owner);
    } catch (e) {
      fail(e);
    }
  };

  const zip = async () => {
    await buildZip(config, data, avatar);
    setPhase("zip");
  };

  const panel = (key: string, body: ReactNode) => (
    <motion.div key={key} className="get-panel" initial={{ opacity: 0, x: 24 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -24 }} transition={spring}>
      {body}
    </motion.div>
  );

  let content: ReactNode;
  if (phase === "choose") {
    content = panel("choose", (
      <>
        <div className="dialog-hero">
          <Morph shape="sunny" size={64} spin />
          <h2>{t.getTitle}</h2>
        </div>
        <div className="get-options">
          <motion.button type="button" className="get-option main" onClick={start} whileTap={{ scale: 0.97 }} transition={bouncy}>
            <Glyph name="rocket_launch" size={28} />
            <span className="get-option-title">{t.optInstall}</span>
            <span className="get-option-text">{t.optInstallText}</span>
          </motion.button>
          <motion.button type="button" className="get-option" onClick={zip} whileTap={{ scale: 0.97 }} transition={bouncy}>
            <Glyph name="download" size={28} />
            <span className="get-option-title">{t.optZip}</span>
            <span className="get-option-text">{t.optZipText}</span>
          </motion.button>
        </div>
      </>
    ));
  } else if (phase === "zip") {
    content = panel("zip", <ZipSteps t={t} login={config.login} org={org} repo={repo ? config.repoName : undefined} onAgain={() => buildZip(config, data, avatar)} />);
  } else if (phase === "code") {
    content = panel("code", (
      <div className="get-center">
        <h2>{t.codeTitle}</h2>
        <p>{t.codeText}</p>
        <div style={{ display: "flex", gap: "8px", width: "100%", maxWidth: "340px", margin: "14px 0" }}>
          <input
            type="password"
            placeholder="ghp_..."
            style={{ flex: 1, padding: "10px 14px", borderRadius: "10px", border: "1px solid var(--outline-variant)", background: "var(--surface-container-low)", color: "var(--on-surface)" }}
            onKeyDown={(e) => {
              if (e.key === "Enter" && (e.target as HTMLInputElement).value) {
                submitToken((e.target as HTMLInputElement).value.trim());
              }
            }}
            id="gh-token-field"
          />
          <Button
            onClick={() => {
              const el = document.getElementById("gh-token-field") as HTMLInputElement;
              if (el?.value) submitToken(el.value.trim());
            }}
          >
            {t.load}
          </Button>
        </div>
        <Button icon="open_in_new" href={code?.verification_uri}>{t.openGithub}</Button>
      </div>
    ));
  } else if (phase === "confirm") {
    content = panel("confirm", (
      <div className="get-center">
        <Glyph name="info" size={40} className="get-icon" />
        <h2>{repo ? t.repoReplaceTitle : t.replaceTitle}</h2>
        <p>{(repo ? t.repoReplaceText : t.replaceText).replace("{repo}", `${login}/${target(login)}`)}</p>
        <div className="dialog-actions">
          <Button kind="text" onClick={onClose}>{t.cancel}</Button>
          <Button onClick={() => check(login).catch(fail)}>{t.replace}</Button>
        </div>
      </div>
    ));
  } else if (phase === "check") {
    content = panel("check", (
      <div className="get-center">
        <h2>{t.rulesCheck}</h2>
        <Loader />
      </div>
    ));
  } else if (phase === "rules" && updates) {
    content = panel("rules", (
      <>
        <div className="get-center">
          <Glyph name="info" size={40} className="get-icon" />
          <h2>{t.rulesTitle}</h2>
          <p>{t.rulesText.replace("{repo}", `${login}/${target(login)}`).replace("{rules}", updates.names.join(", "))}</p>
        </div>
        <div className="get-options">
          <motion.button type="button" className={`get-option${updates.noKey ? "" : " main"}`} disabled={!!updates.noKey} onClick={() => upload(login, "key").catch(fail)} whileTap={{ scale: 0.97 }} transition={bouncy}>
            <Glyph name="key" size={28} />
            <span className="get-option-title">{t.rulesKey}</span>
            <span className="get-option-text">{updates.noKey === "admin" ? t.rulesKeyAdmin : updates.noKey ? t.rulesKeyRule : `${t.rulesKeyText}${updates.open.length ? ` ${t.rulesKeyOpen.replace("{rules}", updates.open.map((r) => r.name).join(", "))}` : ""}`}</span>
          </motion.button>
          <motion.button type="button" className={`get-option${updates.noKey ? " main" : ""}`} onClick={() => upload(login, "pulls").catch(fail)} whileTap={{ scale: 0.97 }} transition={bouncy}>
            <Glyph name="commit" size={28} />
            <span className="get-option-title">{t.rulesPulls}</span>
            <span className="get-option-text">{t.rulesPullsText}</span>
          </motion.button>
        </div>
      </>
    ));
  } else if (phase === "work") {
    content = panel("work", (
      <div className="get-center">
        <h2>{t.installing}</h2>
        <ol className="work-steps">
          {[...(way ? [t.workUpdates] : []), ...t.workSteps].map((label, i) => (
            <li key={label} className={i < step ? "done" : i === step ? "now" : ""}>
              <span className="work-mark">{i < step ? <Glyph name="check" size={18} /> : i === step ? <Loader /> : null}</span>
              {label}
            </li>
          ))}
        </ol>
      </div>
    ));
  } else if (phase === "done") {
    content = panel("done", (
      <div className="get-center">
        <Morph shape="flower" size={72} spin className="get-icon" />
        <h2>{pull ? t.donePull : repo ? t.repoDoneTitle : t.doneTitle}</h2>
        <p>{pull ? t.donePullText : repo ? t.repoDoneText : t.doneText}</p>
        {byHand && <p>{t.pullsByHand}</p>}
        <div className="dialog-actions center">
          {byHand && <Button kind="tonal" icon="open_in_new" href={`https://github.com/${login}/${target(login)}/settings/actions`}>{t.openSettings}</Button>}
          {pull ? <Button icon="open_in_new" href={pull}>{t.openPull}</Button> : <>
          <Button kind="tonal" icon="monitoring" href={`https://github.com/${login}/${target(login)}/actions/workflows/${repo ? "update-readme.yml" : "update.yml"}`}>{t.openActions}</Button>
          <Button icon={repo ? "book_2" : "person"} href={repo ? `https://github.com/${login}/${target(login)}` : `https://github.com/${login}`}>{repo ? t.openRepo : t.openProfile}</Button>
          </>}
        </div>
      </div>
    ));
  } else {
    content = panel("error", (
      <div className="get-center">
        <Glyph name="info" size={40} className="get-icon" />
        <h2>{error}</h2>
        <div className="dialog-actions center">
          <Button kind="text" onClick={() => setPhase("choose")}>{t.back}</Button>
          <Button icon="restart_alt" onClick={start}>{t.retry}</Button>
        </div>
      </div>
    ));
  }

  return (
    <motion.div className="scrim" onClick={phase === "work" ? undefined : onClose} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
      <motion.div className="dialog get" layout onClick={(e) => e.stopPropagation()} initial={{ opacity: 0, scale: 0.88, y: 30 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.94 }} transition={spring}>
        {phase !== "work" && <div className="get-close"><IconButton icon="close" title={t.close} onClick={onClose} /></div>}
        <AnimatePresence mode="wait" initial={false}>{content}</AnimatePresence>
      </motion.div>
    </motion.div>
  );
}

function ZipSteps({ t, login, org, repo, onAgain }: { t: Dict; login: string; org: boolean; repo?: string; onAgain: () => void }) {
  const steps: [string, ReactNode][] = repo
    ? [
        [t.repoDl1, <Button kind="tonal" icon="open_in_new" href={`https://github.com/${login}/${repo}`}>{t.repoDl1Btn}</Button>],
        [t.repoDl2, null],
        [t.repoDl3, null],
      ]
    : [
    [org ? t.dl1Org : t.dl1, <Button kind="tonal" icon="add" href={org ? `https://github.com/organizations/${login}/repositories/new` : "https://github.com/new"}>{t.dl1Btn}</Button>],
    [org ? t.dl2Org : t.dl2, <Button kind="tonal" icon="open_in_new" href={`https://github.com/${login}/${PROFILE_REPO(login, org)}`}>{t.dl2Btn}</Button>],
    [t.dl3, null],
  ];
  return (
    <>
      <div className="dialog-hero">
        <Morph shape="sunny" size={64} spin />
        <h2>{t.dlTitle}</h2>
      </div>
      <ol className="steps">
        {steps.map(([text, extra], i) => (
          <motion.li key={i} initial={{ opacity: 0, x: -16 }} animate={{ opacity: 1, x: 0 }} transition={{ ...spring, delay: 0.1 + i * 0.08 }}>
            <span className="step-num">{i + 1}</span>
            <div className="step-body">
              <p>{text}</p>
              {extra}
            </div>
          </motion.li>
        ))}
      </ol>
      <div className="dialog-actions">
        <Button kind="text" icon="download" onClick={onAgain}>{t.dlAgain}</Button>
      </div>
    </>
  );
}

function Landing({ login, t, dark, lang, onRemix, onScratch }: { login: string; t: Dict; dark: boolean; lang: Lang; onRemix: (c: Config) => void; onScratch: () => void }) {
  const [theirs, setTheirs] = useState<Config | null>(null);
  const [missing, setMissing] = useState(false);
  const [view, setView] = useState<{ data: Data; avatar: string | null } | null>(null);
  const isRepo = login.includes("/");
  useEffect(() => {
    const name = encodeURIComponent(login);
    const configUrl = isRepo
      ? `https://raw.githubusercontent.com/${name}/main/.readme/readme.json`
      : `https://raw.githubusercontent.com/${name}/${name}/main/profile.json`;
    fetch(configUrl)
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((c: Config) => setTheirs(migrate(c, lang)))
      .catch(() => setMissing(true));
    if (isRepo) {
      loadRepo(login).then(setView).catch(() => {});
    } else {
      loadProfile(login).then(setView).catch(() => {});
    }
  }, [login]);
  const hero = useMemo(() => {
    if (!theirs) return null;
    const theme = dark ? "dark" : "light";
    const svg = render(theirs, view?.data ?? DEMO, store, view?.avatar ?? null, [theme])[`assets/hero-${theme}.svg`];
    return URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" }));
  }, [theirs, view, dark]);
  useEffect(() => () => {
    if (hero) URL.revokeObjectURL(hero);
  }, [hero]);
  return (
    <main className="landing">
      <motion.div className="land-card" initial={{ opacity: 0, y: 30, scale: 0.96 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={spring}>
        <Logo />
        <h1>{t.landTitle}</h1>
        <p>{t.landText.replace("{login}", login)}</p>
        <div className="land-preview">
          <AnimatePresence mode="wait">
            {hero ? (
              <motion.img draggable={false} key="h" src={hero} alt={login} initial={{ opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }} transition={spring} />
            ) : missing ? (
              <motion.p key="m" className="note" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>{t.landMissing}</motion.p>
            ) : (
              <motion.div key="l" className="land-loading" exit={{ opacity: 0 }}><Loader /></motion.div>
            )}
          </AnimatePresence>
        </div>
        <div className="land-actions">
          <Button icon="auto_awesome_mosaic" onClick={() => theirs && onRemix(theirs)} disabled={!theirs}>{t.landRemix}</Button>
          <Button kind="tonal" icon="edit_square" onClick={onScratch}>{t.landScratch}</Button>
          <Button kind="text" icon="brand:github" href={REPO_URL}>{t.landRepo}</Button>
        </div>
      </motion.div>
    </main>
  );
}
