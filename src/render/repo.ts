import { LANG_ICONS, pickIcon } from "./blocks";
import { withDefaults } from "./index";
import type { Config, Data, Entry, Group, Item, Lang, Shortcut } from "./types";

// Repository facts from the GitHub REST API. Works without a token (60 requests per hour per address);
// file contents come from raw.githubusercontent.com, which is not counted against that quota.
export type RepoErrorCode = "badInput" | "notFound" | "limit" | "failed";

export class RepoError extends Error {
  constructor(
    readonly code: RepoErrorCode,
    readonly reset?: Date,
  ) {
    super(code);
  }
}

export interface RepoFacts {
  owner: string;
  name: string;
  url: string;
  avatarUrl: string;
  description: string;
  homepage: string;
  branch: string;
  stars: number;
  forks: number;
  issues: number;
  language: string | null;
  topics: string[];
  license: string;
  languages: [string, number][];
  release: { tag: string; date: string } | null;
  ci: "passing" | "failing" | "running" | null;
  files: string[];
  dirs: string[];
  watchers: number;
  size: number;
  pushed: string;
  saved: Config | null; // .readme/readme.json, when the repository already uses an Expressive Readme
  readme: string;
  manifests: { package?: Record<string, any>; cargo?: string; pyproject?: string; setupPy?: string; requirements?: string; gomod?: string };
}

const API = "https://api.github.com";
const RAW = "https://raw.githubusercontent.com";

// owner/name, a github.com address, or a deep link such as github.com/owner/name/tree/main.
export function parseRepo(input: string): { owner: string; name: string } {
  const parts = input
    .trim()
    .replace(/^https?:\/\//, "")
    .replace(/^(www\.)?github\.com\//, "")
    .replace(/[?#].*$/, "")
    .split("/")
    .filter(Boolean);
  if (parts.length < 2) throw new RepoError("badInput");
  const owner = parts[0];
  const name = parts[1].replace(/\.git$/, "");
  if (!/^[A-Za-z0-9](?:[A-Za-z0-9-]{0,38})$/.test(owner) || !/^[A-Za-z0-9._-]{1,100}$/.test(name) || name === "." || name === "..") throw new RepoError("badInput");
  return { owner, name };
}

async function api<T>(path: string, token?: string): Promise<T> {
  const headers: Record<string, string> = { Accept: "application/vnd.github+json" };
  if (token) headers.Authorization = `Bearer ${token}`;
  let r: Response;
  try {
    r = await fetch(`${API}/${path}`, { headers });
  } catch {
    throw new RepoError("failed");
  }
  if (r.status === 404) throw new RepoError("notFound");
  if (r.status === 429 || (r.status === 403 && r.headers.get("x-ratelimit-remaining") === "0")) {
    const retry = Number(r.headers.get("retry-after"));
    const reset = Number(r.headers.get("x-ratelimit-reset"));
    const at = retry > 0 ? Date.now() + retry * 1000 : reset > 0 ? reset * 1000 : 0;
    throw new RepoError("limit", at ? new Date(at) : undefined);
  }
  if (!r.ok) throw new RepoError("failed");
  return (await r.json()) as T;
}

// Endpoints that may legitimately be empty (no release, Actions off): null, but a rate limit still surfaces.
async function optional<T>(p: Promise<T>): Promise<T | null> {
  try {
    return await p;
  } catch (e) {
    if (e instanceof RepoError && e.code === "limit") throw e;
    return null;
  }
}

async function raw(owner: string, name: string, branch: string, path: string): Promise<string | null> {
  try {
    const r = await fetch(`${RAW}/${owner}/${name}/${branch}/${path}`);
    return r.ok ? await r.text() : null;
  } catch {
    return null;
  }
}

function ciState(run: any): RepoFacts["ci"] {
  if (!run) return null;
  if (run.status !== "completed") return "running";
  if (run.conclusion === "success") return "passing";
  if (["failure", "timed_out", "startup_failure"].includes(run.conclusion)) return "failing";
  return null;
}

export async function fetchRepo(input: string, token?: string): Promise<RepoFacts> {
  const { owner, name: wanted } = parseRepo(input);
  const full = `${encodeURIComponent(owner)}/${encodeURIComponent(wanted)}`;
  const repo = await api<any>(`repos/${full}`, token);
  const name: string = repo.name ?? wanted;
  const branch: string = repo.default_branch || "main";

  const [languages, release, contents, runs] = await Promise.all([
    optional(api<Record<string, number>>(`repos/${full}/languages`, token)),
    optional(api<any>(`repos/${full}/releases/latest`, token)),
    optional(api<{ name: string; type?: string }[]>(`repos/${full}/contents`, token)),
    optional(api<any>(`repos/${full}/actions/runs?per_page=1&branch=${encodeURIComponent(branch)}`, token)),
  ]);

  const files = (contents ?? []).map((e) => e.name);
  const dirs = (contents ?? []).filter((e) => e.type === "dir").map((e) => e.name);
  const find = (re: RegExp) => files.find((n) => re.test(n));
  const read = (file: string | undefined) => (file ? raw(owner, name, branch, file) : Promise.resolve(null));
  const [savedText, readme, pkgText, cargo, pyproject, setupPy, requirements, gomod] = await Promise.all([
    raw(owner, name, branch, ".readme/readme.json"),
    read(find(/^readme(\.md|\.markdown)?$/i)),
    read(find(/^package\.json$/)),
    read(find(/^Cargo\.toml$/)),
    read(find(/^pyproject\.toml$/)),
    read(find(/^setup\.py$/)),
    read(find(/^requirements\.txt$/)),
    read(find(/^go\.mod$/)),
  ]);
  let pkg: Record<string, any> | undefined;
  try {
    pkg = pkgText ? JSON.parse(pkgText) : undefined;
  } catch {}

  let saved: Config | null = null;
  try {
    const parsed = savedText ? JSON.parse(savedText) : null;
    if (parsed && parsed.version === 1 && parsed.hero && parsed.mode === "repo") saved = parsed;
  } catch {}

  const spdx: string | undefined = repo.license?.spdx_id;
  return {
    owner: repo.owner?.login ?? owner,
    name,
    url: repo.html_url ?? `https://github.com/${owner}/${name}`,
    avatarUrl: repo.owner?.avatar_url ?? "",
    description: (repo.description || "").trim(),
    homepage: repo.homepage || "",
    branch,
    stars: repo.stargazers_count || 0,
    forks: repo.forks_count || 0,
    issues: repo.open_issues_count || 0,
    language: repo.language || null,
    topics: Array.isArray(repo.topics) ? repo.topics : [],
    license: spdx && spdx !== "NOASSERTION" ? spdx : repo.license?.name || "",
    languages: Object.entries(languages ?? {}).sort((a, b) => b[1] - a[1]).slice(0, 7),
    release: release ? { tag: release.tag_name, date: release.published_at || release.created_at || "" } : null,
    ci: ciState(runs?.workflow_runs?.[0]),
    files,
    dirs,
    watchers: repo.subscribers_count ?? repo.watchers_count ?? 0,
    size: repo.size || 0,
    pushed: repo.pushed_at || "",
    saved,
    readme: readme ?? "",
    manifests: { package: pkg, cargo: cargo ?? undefined, pyproject: pyproject ?? undefined, setupPy: setupPy ?? undefined, requirements: requirements ?? undefined, gomod: gomod ?? undefined },
  };
}

// The figures behind the stats and languages cards.
export function repoData(f: RepoFacts): Data {
  return {
    stars: f.stars,
    contributions: 0,
    repos: 0,
    followers: 0,
    languages: f.languages,
    days: [],
    series: [],
    streak: { current: 0, longest: 0 },
    pins: [],
    all: [],
    repo: { forks: f.forks, issues: f.issues, watchers: f.watchers, size: f.size, updated: f.pushed, language: f.language ?? undefined, license: f.license, release: f.release, ci: f.ci ? { state: f.ci } : null, topics: f.topics },
  };
}

// README parsing
const FEATURE_ICONS: [string[], string][] = [
  [["fast", "speed", "perf", "quick", "lightweight", "small"], "bolt"],
  [["secure", "security", "auth", "privacy", "safe", "encrypt"], "verified"],
  [["cli", "command", "terminal", "shell"], "terminal"],
  [["theme", "design", "style", "color", "ui"], "palette"],
  [["cross", "platform", "linux", "windows", "macos", "browser"], "public"],
  [["plugin", "extension", "api", "integration"], "widgets"],
  [["offline", "cache", "storage", "database", "sync"], "database"],
  [["docker", "container", "deploy", "cloud"], "deployed_code"],
  [["test", "lint", "quality"], "check"],
  [["translat", "language", "locale", "i18n"], "translate"],
];

export const FEATURE_ICON_NAMES = [...FEATURE_ICONS.map(([, n]) => n), "check"];

// Whole-word prefix match, so "ui" does not fire on "builds".
function featureIcon(label: string) {
  const hay = label.toLowerCase();
  for (const [keys, name] of FEATURE_ICONS) if (keys.some((k) => new RegExp(`\\b${k}`).test(hay))) return name;
  return "check";
}

// Markdown to plain text for card labels.
export function clean(s: string) {
  return s
    .replace(/!\[[^\]]*\]\([^)]*\)/g, "")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/<[^>]+>/g, "")
    .replace(/\*\*|__|`/g, "")
    .replace(/\*(\S(?:[^*]*\S)?)\*/g, "$1")
    .replace(/\s+/g, " ")
    .trim();
}

interface Section {
  level: number;
  title: string;
  lines: string[];
}

export function sections(md: string): Section[] {
  const out: Section[] = [];
  let cur: Section | null = null;
  let fence = false;
  for (const line of md.split(/\r?\n/)) {
    if (/^\s*(```|~~~)/.test(line)) fence = !fence;
    const h = !fence ? /^(#{1,6})\s+(.*?)\s*#*\s*$/.exec(line) : null;
    if (h) {
      cur = { level: h[1].length, title: clean(h[2]), lines: [] };
      out.push(cur);
    } else if (cur) cur.lines.push(line);
  }
  return out;
}

// Body of the first section whose title matches, including its subsections.
export function find(secs: Section[], re: RegExp): string[] | null {
  const i = secs.findIndex((s) => re.test(s.title));
  if (i < 0) return null;
  const out = [...secs[i].lines];
  for (const s of secs.slice(i + 1)) {
    if (s.level <= secs[i].level) break;
    out.push(`__H${s.level}__ ${s.title}`, ...s.lines);
  }
  return out;
}

// A card row holds one short line: keep the first sentence and cap the length.
export function short(text: string, max = 100) {
  const first = text.split(/(?<=[.!?])\s/)[0];
  return first.length > max ? first.slice(0, max - 1).replace(/\s+\S*$/, "") + "…" : first;
}

function bullets(lines: string[], max: number) {
  const out: string[] = [];
  for (const l of lines) {
    const m = /^[-*+]\s+(.*)$/.exec(l) ?? /^\d+\.\s+(.*)$/.exec(l);
    if (m && !l.startsWith("__H")) {
      const text = short(clean(m[1]));
      if (text) out.push(text);
    }
    if (out.length >= max) break;
  }
  return out;
}

export function firstParagraph(lines: string[], max = 220) {
  const buf: string[] = [];
  let fence = false;
  for (const l of lines) {
    if (/^\s*(```|~~~)/.test(l)) {
      fence = !fence;
      continue;
    }
    if (fence) continue;
    const t = l.trim();
    if (!t || /^(<|!\[|\[!\[|\||#|>|__H)/.test(t)) {
      if (buf.length) break;
      continue;
    }
    buf.push(t);
  }
  const text = clean(buf.join(" "));
  return text.length > max ? text.slice(0, max - 1).replace(/\s+\S*$/, "") + "…" : text;
}

function firstCodeBlock(lines: string[], max = 8) {
  const start = lines.findIndex((l) => /^\s*(```|~~~)/.test(l));
  if (start < 0) return [];
  const out: string[] = [];
  for (const l of lines.slice(start + 1)) {
    if (/^\s*(```|~~~)/.test(l)) break;
    if (l.trim()) out.push(l.replace(/^\s*\$\s+/, "").trimEnd());
    if (out.length >= max) break;
  }
  return out;
}

function shortcutsFrom(lines: string[]): Shortcut[] {
  const out: Shortcut[] = [];
  for (const l of lines) {
    const row = /^\|(.+)\|\s*$/.exec(l.trim());
    if (row) {
      const cells = row[1].split("|").map((x) => clean(x));
      if (cells.length >= 2 && cells[0] && !/^[-: ]+$/.test(cells[0]) && !/^(key|keys|shortcut|keyboard|action)s?$/i.test(cells[0])) out.push({ keys: cells[0], label: cells[1] });
      continue;
    }
    const b = /^[-*+]\s+(.*)$/.exec(l);
    if (b) {
      const m = /^([^:]{1,30}):\s*(.+)$/.exec(clean(b[1]));
      if (m) out.push({ keys: m[1].trim(), label: m[2].trim() });
    }
  }
  return out.slice(0, 8);
}

// Install and build steps from the manifests and lock files at the repository root.
function setup(f: RepoFacts) {
  const files = new Set(f.files);
  const m = f.manifests;
  const install = [`git clone https://github.com/${f.owner}/${f.name}.git`, `cd ${f.name}`];
  const build: string[] = [];
  const run: string[] = [];
  if (m.package) {
    const pm = files.has("pnpm-lock.yaml") ? "pnpm" : files.has("yarn.lock") ? "yarn" : files.has("bun.lock") || files.has("bun.lockb") ? "bun" : "npm";
    install.push(pm === "yarn" ? "yarn" : `${pm} install`);
    const scripts: Record<string, string> = m.package.scripts ?? {};
    if (scripts.build) build.push(`${pm} run build`);
    if (scripts.dev) run.push(`${pm} run dev`);
    else if (scripts.start) run.push(`${pm} start`);
  } else if (m.cargo) {
    build.push("cargo build --release");
    run.push("cargo run --release");
  } else if (m.pyproject || m.setupPy) {
    install.push("python -m venv .venv", "source .venv/bin/activate", "pip install -e .");
  } else if (m.requirements) {
    install.push("python -m venv .venv", "source .venv/bin/activate", "pip install -r requirements.txt");
  } else if (m.gomod) {
    build.push("go build ./...");
  }
  if (!build.length && [...files].some((n) => /^makefile$/i.test(n))) build.push("make");
  if (files.has("Dockerfile")) {
    build.push(`docker build -t ${f.name} .`);
    run.push(`docker run --rm ${f.name}`);
  }
  return { install, build, run };
}

// A short tree of the top level of the repository, with a note for the folders everyone knows.
const FOLDER_NOTES: Record<string, string> = {
  src: "Source code",
  lib: "Library code",
  app: "Application",
  packages: "Workspace packages",
  docs: "Documentation",
  test: "Tests",
  tests: "Tests",
  scripts: "Helper scripts",
  public: "Static files",
  assets: "Images and other assets",
  examples: "Usage examples",
  bin: "Executables",
  config: "Configuration",
  ".github": "Workflows and templates",
};
const SKIP_DIRS = /^(\.git|node_modules|dist|build|target|out|\.idea|\.vscode|\.readme|__pycache__|venv|\.venv)$/;
const KEY_FILES = /^(package\.json|Cargo\.toml|pyproject\.toml|go\.mod|Makefile|Dockerfile|docker-compose\.ya?ml|LICENSE.*|CONTRIBUTING\.md)$/i;

function treeFrom(f: RepoFacts, notes: Map<string, string>) {
  const lines: string[] = [];
  const dirs = f.dirs.filter((d) => !SKIP_DIRS.test(d)).slice(0, 9);
  for (const d of dirs) {
    const note = notes.get(d) ?? FOLDER_NOTES[d];
    lines.push(note ? `${d}/  # ${note}` : `${d}/`);
  }
  for (const n of f.files.filter((x) => !f.dirs.includes(x) && KEY_FILES.test(x)).slice(0, 4)) lines.push(notes.has(n) ? `${n}  # ${notes.get(n)}` : n);
  return lines.join("\n");
}

// Card text for a repository, taken from its files. The result is the starting point: every field is editable.
export function repoContent(f: RepoFacts) {
  const secs = f.readme ? sections(f.readme) : [];
  const grab = (re: RegExp) => find(secs, re);
  const feat = grab(/features|highlights/i);
  const usage = grab(/^(usage|quick ?start|getting started|example)/i);
  const keys = grab(/shortcut|hotkey|keybinding|keyboard/i);
  const arch = grab(/architecture|structure|how it works|design/i);
  const contrib = grab(/^contribut/i);
  const translate = grab(/translat|localiz|localis|i18n/i);
  const s = setup(f);
  const code = (re: RegExp) => {
    const body = grab(re);
    return body ? firstCodeBlock(body, 10) : [];
  };
  const installDoc = code(/^(install|setup|download)/i);
  const buildDoc = code(/^(build|compil|development|developing|from source)|building/i);
  const archItems = arch ? bullets(arch, 5) : [];
  const archEntries: Entry[] = archItems.map((line) => {
    const m = /^([\w./@-]{1,28})\s*[:—–-]\s*(.+)$/.exec(line);
    return m ? { name: m[1], text: m[2] } : { name: "", text: line };
  });
  const notes = new Map(archEntries.filter((e) => e.name).map((e) => [e.name.replace(/\/+$/, ""), e.text]));
  const tree = treeFrom(f, notes);
  const features: Item[] = (feat ? bullets(feat, 6) : []).map((label) => ({ icon: featureIcon(label), label }));
  const groups: Group[] = features.length ? [{ title: "", items: features }] : [];
  const hasContributing = f.files.some((n) => /^contributing(\.md)?$/i.test(n));
  return {
    features: groups,
    install: installDoc.length ? installDoc : s.install,
    build: buildDoc.length ? buildDoc : s.build,
    usage: usage && firstCodeBlock(usage).length ? firstCodeBlock(usage) : s.run,
    shortcuts: keys ? shortcutsFrom(keys) : [],
    architecture: tree,
    contributing: contrib ? firstParagraph(contrib) : hasContributing ? "See CONTRIBUTING.md for how to contribute." : "",
    translate: translate ? firstParagraph(translate) : "",
  };
}

// A saved setup keeps its own text. Loading a repository fills the cards from the repository once,
// and every later refresh only updates the figures.
export function applyRepo(c: Config, f: RepoFacts, lang: Lang): Config {
  // A repository that already uses an Expressive Readme opens exactly as it was saved.
  if (f.saved) return { ...withDefaults({ ...f.saved, login: f.owner, repoName: f.name, mode: "repo" }, lang) };
  const t = repoContent(f);
  const chips: Item[] = [];
  if (f.language) chips.push({ icon: LANG_ICONS[f.language] || "code", label: f.language });
  if (f.license) chips.push({ icon: "gavel", label: f.license });
  if (f.release) chips.push({ icon: "sell", label: f.release.tag });
  const buttons = [];
  const ru = lang === "ru";
  if (f.homepage) buttons.push({ icon: "language", label: ru ? "Сайт" : "Website", url: f.homepage, style: "filled" as const });
  buttons.push({ icon: "download", label: ru ? "Релизы" : "Releases", url: `${f.url}/releases`, style: buttons.length ? ("tonal" as const) : ("filled" as const) });
  buttons.push({ icon: "bug_report", label: ru ? "Задачи" : "Issues", url: `${f.url}/issues`, style: "tonal" as const });
  return {
    ...c,
    mode: "repo",
    login: f.owner,
    repoName: f.name,
    hero: {
      ...c.hero,
      greeting: `${f.owner} /`,
      name: "",
      subtitle: f.description || firstParagraph(sections(f.readme)[0]?.lines ?? [], 140) || c.hero.subtitle,
      chips: chips.slice(0, 4),
      // The picture is an icon that suits the project; the owner's avatar stays one click away.
      avatarSource: "icon",
      avatarIcon: pickIcon({ name: f.name, text: f.description, fork: false, stars: f.stars, language: f.language, topics: f.topics, url: f.url }),
    },
    features: { ...c.features, groups: t.features.length ? t.features : c.features.groups },
    install: { ...c.install, lines: t.install },
    build: { ...c.build, lines: t.build },
    usage: { ...c.usage, lines: t.usage },
    shortcuts: { ...c.shortcuts, items: t.shortcuts },
    architecture: { title: c.architecture.title, tree: t.architecture || c.architecture.tree },
    contributing: {
      title: c.contributing.title,
      cards: [
        { icon: "handshake", title: c.contributing.cards[0]?.title ?? "Contribute", text: t.contributing || c.contributing.cards[0]?.text || "" },
        ...(t.translate ? [{ icon: "translate", title: c.contributing.cards[1]?.title ?? "Translate", text: t.translate }] : []),
      ],
    },
    license: { ...c.license, name: f.license || c.license.name },
    // The demo pictures do not belong to a real project; uploaded ones stay.
    screenshots: { ...c.screenshots, items: c.screenshots.items.filter((x) => !x.image.startsWith("data:image/svg+xml,")) },
    buttons: { ...c.buttons, items: buttons },
  };
}
