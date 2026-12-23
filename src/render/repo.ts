import { parseTodo, TODO_FILES } from "./todo";
import { LANG_ICONS, pickIcon } from "./blocks";
import { defaultTitle, newCardId, repoDefaults, withDefaults } from "./index";
import type { CardType, CommandGroup, Config, ContributingData, Data, Entry, GalleryData, Group, InfoCard, Item, Lang, LicenseData, ListData, RepoCard, Shot, Shortcut, ShortcutsData, TilesData, TreeData } from "./types";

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
  todo: string; // the first to-do or roadmap file found
  todoFile: string;
  contributingDoc: string; // CONTRIBUTING.md at the root, when there is one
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

// raw.githubusercontent.com, with the token when there is one: private repositories need it here too.
export async function raw(owner: string, name: string, branch: string, path: string, token?: string): Promise<string | null> {
  try {
    const headers: Record<string, string> = {};
    if (token) headers.Authorization = `Bearer ${token}`;
    const r = await fetch(`${RAW}/${owner}/${name}/${branch}/${path}`, { headers });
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
  const read = (file: string | undefined) => (file ? raw(owner, name, branch, file, token) : Promise.resolve(null));
  const todoFile = find(/^todo(\.md|\.markdown)?$/i) ?? find(/^roadmap(\.md|\.markdown)?$/i);
  const [savedText, readme, pkgText, cargo, pyproject, setupPy, requirements, gomod, contribDoc, todo] = await Promise.all([
    raw(owner, name, branch, ".readme/readme.json", token),
    read(find(/^readme(\.md|\.markdown)?$/i)),
    read(find(/^package\.json$/)),
    read(find(/^Cargo\.toml$/)),
    read(find(/^pyproject\.toml$/)),
    read(find(/^setup\.py$/)),
    read(find(/^requirements\.txt$/)),
    read(find(/^go\.mod$/)),
    read(find(/^contributing(\.md|\.markdown)?$/i) ?? "CONTRIBUTING.md"),
    read(todoFile),
  ]);
  let pkg: Record<string, any> | undefined;
  try {
    pkg = pkgText ? JSON.parse(pkgText) : undefined;
  } catch {}

  let saved: Config | null = null;
  try {
    const parsed = savedText ? JSON.parse(savedText) : null;
    // v1 saved one block per key; v2 saves a list of cards. Both open; v2 through withDefaults as is.
    if (parsed && parsed.mode === "repo" && (parsed.version === 1 || parsed.version === 2 || Array.isArray(parsed.cards))) saved = parsed;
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
    todo: todo ?? "",
    todoFile: todo ? todoFile! : "",
    contributingDoc: contribDoc ?? "",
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
    repo: { forks: f.forks, issues: f.issues, watchers: f.watchers, size: f.size, updated: f.pushed, language: f.language ?? undefined, license: f.license, release: f.release, ci: f.ci ? { state: f.ci } : null, topics: f.topics, branch: f.branch, description: f.description, homepage: f.homepage, url: f.url },
  };
}

// The repository's own structure, read from the git tree API: one call, the whole repo.
// Skip dirs and deep or huge trees are cut, the folders everyone knows get their note, and the
// result is the same tree text the architecture card already renders.
const TREE_SKIP = /^(\.git|node_modules|dist|build|target|out|\.next|\.nuxt|coverage|vendor|__pycache__|venv|\.venv|\.idea|\.vscode|\.readme|\.profile|\.cache|tmp|bower_components|\.gradle|\.terraform|server_modules|Pods)$/;
const TREE_MAX_DEPTH = 3;
const TREE_MAX_NODES = 40;

interface TreeEntry {
  path: string;
  type: "blob" | "tree";
}

export function treeText(entries: TreeEntry[], notes?: Map<string, string>): string {
  // Build a nested map first, so directories can be pruned when nothing of theirs survives.
  interface Node {
    name: string;
    dir: boolean;
    children: Map<string, Node>;
  }
  const root: Node = { name: "", dir: true, children: new Map() };
  let count = 0;
  for (const e of entries) {
    if (count >= TREE_MAX_NODES * 3) break;
    const parts = e.path.split("/").filter(Boolean);
    if (!parts.length || parts.some((p) => TREE_SKIP.test(p))) continue;
    let node = root;
    let ok = true;
    for (let d = 0; d < parts.length; d++) {
      const last = d === parts.length - 1;
      const name = parts[d];
      let child = node.children.get(name);
      if (!child) {
        if (d >= TREE_MAX_DEPTH && !last) {
          ok = false;
          break;
        }
        child = { name, dir: !last || e.type === "tree", children: new Map() };
        node.children.set(name, child);
      }
      node = child;
    }
    if (ok) count++;
  }
  const note = (n: Node, path: string) => notes?.get(path.replace(/\/+$/, "")) ?? FOLDER_NOTES[n.name];
  const lines: string[] = [];
  const walk = (node: Node, depth: number, prefix: string) => {
    const kids = [...node.children.values()].sort((a, b) => (a.dir === b.dir ? a.name.localeCompare(b.name) : a.dir ? -1 : 1));
    for (const child of kids) {
      if (lines.length >= TREE_MAX_NODES) return;
      if (child.dir && child.children.size === 0 && !note(child, child.name)) continue; // empty and unremarkable: out
      const path = prefix + child.name;
      const text = child.dir ? `${path}/` : path;
      const n = note(child, path);
      lines.push("  ".repeat(depth) + text + (n ? "  # " + n : ""));
      if (child.dir && depth + 1 < TREE_MAX_DEPTH) walk(child, depth + 1, path + "/");
    }
  };
  walk(root, 0, "");
  return lines.join("\n");
}

export async function fetchTree(owner: string, name: string, branch: string, token?: string, notes?: Map<string, string>): Promise<string> {
  const full = `${encodeURIComponent(owner)}/${encodeURIComponent(name)}`;
  const data = await api<{ tree?: TreeEntry[] }>(`repos/${full}/git/trees/${encodeURIComponent(branch)}?recursive=1`, token);
  if (!Array.isArray(data.tree)) return "";
  return treeText(data.tree, notes);
}

// README parsing
const FEATURE_ICONS: [string[], string][] = [
  [["fast", "speed", "perf", "quick", "lightweight", "small", "blazing", "instant", "lag-free", "responsive"], "bolt"],
  [["secure", "security", "auth", "privacy", "safe", "encrypt", "permission"], "verified"],
  [["cli", "command", "terminal", "shell", "tty"], "terminal"],
  [["theme", "design", "style", "color", "ui", "material", "dark mode"], "palette"],
  [["cross", "platform", "linux", "windows", "macos", "browser", "web app"], "public"],
  [["plugin", "extension", "api", "integration", "hook", "addon"], "widgets"],
  [["offline", "cache", "storage", "database", "sync", "local-first"], "database"],
  [["docker", "container", "deploy", "cloud", "server", "hosting"], "deployed_code"],
  [["test", "lint", "quality", "coverage"], "check"],
  [["translat", "language", "locale", "i18n"], "translate"],
  [[" ai", "gpt", "llm", "neural", "machine learning", "model"], "psychology"],
  [["search", "find", "query", "filter"], "search"],
  [["music", "audio", "sound", "player", "radio", "podcast"], "music_note"],
  [["game", "minecraft", "mod "], "sports_esports"],
  [["map", "geo", "location", "place", "travel"], "location_on"],
  [["mobile", "phone", "android", "ios", "tablet"], "mobile"],
  [["notification", "alert", "remind", "calendar"], "schedule"],
  [["file", "folder", "document", "note", "markdown"], "description"],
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
  const install = ["git clone {{repo_url}}.git", "cd {{repo}}"];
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

// A leading emoji or symbol is decoration, not part of the label.
function stripLead(s: string) {
  const out = s.replace(/^[^\p{L}\p{N}]+/u, "").trim();
  return out || s.trim();
}

// Code fences under subsection headings become command groups: "### macOS / ### Windows / ..."
// is exactly how READMEs ship per-platform install steps. Fences before any heading land in an
// unnamed group; a repeated label gets the section in front of it.
function groupedCode(lines: string[] | null, section: string): CommandGroup[] {
  if (!lines) return [];
  const groups: CommandGroup[] = [];
  let cur: CommandGroup | null = null;
  let inFence = false;
  for (const line of lines) {
    const h = /^__H\d__ (.*)$/.exec(line);
    if (h) {
      cur = { label: clean(h[1]), language: "bash", lines: [] };
      groups.push(cur);
      continue;
    }
    const fence = /^\s*(?:```|~~~)\s*([\w+-]*)/.exec(line);
    if (fence) {
      if (!inFence) {
        inFence = true;
        if (!cur) {
          cur = { label: "", language: "bash", lines: [] };
          groups.push(cur);
        }
        if (fence[1]) cur.language = fence[1];
      } else inFence = false;
      continue;
    }
    if (inFence && cur) {
      const t = line.replace(/^\s*\$\s+/, "").trimEnd();
      if (t) cur.lines.push(t);
    }
  }
  const seen = new Map<string, number>();
  return groups
    .map((g) => ({ ...g, lines: g.lines.slice(0, 10) }))
    .filter((g) => g.lines.length)
    .map((g) => {
      const label = g.label || section;
      const n = seen.get(label) ?? 0;
      seen.set(label, n + 1);
      return n ? { ...g, label: `${section} · ${g.label}` } : { ...g, label };
    });
}

// Features: bullets, numbered items, bold lines and tables, split into groups by subsection headings.
function featureGroups(lines: string[] | null): Group[] {
  if (!lines) return [];
  const groups: Group[] = [];
  let cur: Group | null = null;
  const push = (raw: string) => {
    const label = short(stripLead(clean(raw)), 100);
    if (!label) return;
    if (!cur) {
      cur = { title: "", items: [] };
      groups.push(cur);
    }
    cur.items.push({ icon: featureIcon(label), label });
  };
  for (const line of lines) {
    const h = /^__H\d__ (.*)$/.exec(line);
    if (h) {
      cur = { title: clean(h[1]), items: [] };
      groups.push(cur);
      continue;
    }
    const row = /^\|(.+)\|\s*$/.exec(line.trim());
    if (row) {
      const cells = row[1].split("|").map((x) => clean(x));
      if (cells.length >= 2 && cells[0] && !/^[-: ]+$/.test(cells[0]) && !/^(feature|name|what|item|option)s?$/i.test(cells[0])) {
        push(cells[1] ? `${cells[0]}: ${cells[1]}` : cells[0]);
      }
      continue;
    }
    const b = /^\s*[-*+]\s+(.*)$/.exec(line) ?? /^\s*\d+[.)]\s+(.*)$/.exec(line);
    if (b) {
      push(b[1]);
      continue;
    }
    const bold = /^\*\*([^*]+)\*\*:?\s*$/.exec(line.trim());
    if (bold) push(bold[1]);
  }
  return groups.filter((g) => g.items.length).slice(0, 4).map((g) => ({ ...g, items: g.items.slice(0, 8) }));
}

// A fenced block that is a file tree, wherever it sits in the README.
function treeDiagram(md: string | null): string | null {
  if (!md) return null;
  const blocks: string[][] = [];
  let cur: string[] | null = null;
  for (const line of md.split(/\r?\n/)) {
    if (/^\s*(?:```|~~~)/.test(line)) {
      if (cur) {
        blocks.push(cur);
        cur = null;
      } else cur = [];
      continue;
    }
    if (cur) cur.push(line);
  }
  if (cur) blocks.push(cur);
  for (const block of blocks) {
    const text = block.join("\n").replace(/\s+$/, "");
    if (!text.trim()) continue;
    const treeChars = (text.match(/[├└│]/g) ?? []).length;
    const dirLines = (text.match(/^\s*[^\s/|]+\/\s*$/gm) ?? []).length;
    if (treeChars >= 3 || dirLines >= 3 || (treeChars >= 1 && dirLines >= 1)) return text;
  }
  return null;
}

// Screenshots the README already shows: repository-relative image paths, badges and logos excluded.
const BADGE = /(shields\.io|badge|travis|appveyor|codecov|coveralls|deepscan|sonarcloud|codebeat|dcbadge|forthebadge|badgen|netlify\/api|vercel\/api|roadmap\.sh|komarev|visitor|hitcounter|opencollective|tiered\.io)/i;
const SHOT_DIR = /^(docs?|images?|img|assets?|screenshots?|media|static|resources?|\.github|public)\//i;
const IMG_EXT = /\.(png|jpe?g|gif|webp|avif)$/i;

function shotsFrom(md: string | null): Shot[] {
  if (!md) return [];
  const found: { path: string; caption: string; score: number; at: number }[] = [];
  let at = 0;
  const add = (alt: string, src: string) => {
    at++;
    const url = src.trim();
    if (!url || url.startsWith("data:") || BADGE.test(url)) return;
    if (!IMG_EXT.test(url.split(/[?#]/)[0])) return;
    const path = url.replace(/^\.\//, "").replace(/^\/+/, "");
    if (!path || path.includes("..") || /^[a-z]+:\/\//i.test(path)) return;
    if (found.some((x) => x.path === path)) return;
    const name = path.split("/").pop()!.replace(/\.[^.]+$/, "").replace(/[-_]+/g, " ").slice(0, 40);
    found.push({ path, caption: clean(alt) || name, score: SHOT_DIR.test(path) ? 1 : 0, at });
  };
  for (const m of md.matchAll(/!\[([^\]]*)\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g)) add(m[1], m[2]);
  for (const m of md.matchAll(/<img[^>]+src=["']([^"']+)["'][^>]*>/gi)) add("", m[1]);
  return found.sort((a, b) => b.score - a.score || a.at - b.at).slice(0, 4).map(({ path, caption }) => ({ path, caption }));
}

// The "Why" section as a small markdown block for the text card.
function toMarkdown(lines: string[]): string {
  const out: string[] = [];
  let para: string[] = [];
  const flush = () => {
    if (para.length) {
      const text = clean(para.join(" "));
      if (text) out.push(text);
      para = [];
    }
  };
  let fence = false;
  for (const line of lines) {
    if (/^\s*(?:```|~~~)/.test(line)) {
      fence = !fence;
      continue;
    }
    if (fence) continue;
    const t = line.trim();
    if (!t) {
      flush();
      continue;
    }
    const h = /^__H\d__ (.*)$/.exec(t);
    if (h) {
      flush();
      out.push(`### ${clean(h[1])}`);
      continue;
    }
    const b = /^\s*[-*+]\s+(.*)$/.exec(line);
    if (b) {
      flush();
      const item = clean(b[1]);
      if (item) out.push(`- ${item}`);
      continue;
    }
    if (/^[|!<]/.test(t)) continue; // tables, html, images
    para.push(t);
  }
  flush();
  return out.join("\n\n").slice(0, 700);
}

export interface RepoContent {
  features: Group[];
  commands: CommandGroup[];
  fallback: { install: string[]; build: string[]; run: string[] };
  shortcuts: Shortcut[];
  tree: string;
  text: string;
  contributing: string;
  translate: string;
  shots: Shot[];
}

// Card text for a repository, taken from its files. The result is the starting point: every field is editable.
export function repoContent(f: RepoFacts): RepoContent {
  const secs = f.readme ? sections(f.readme) : [];
  const grab = (re: RegExp) => find(secs, re);
  const feat = grab(/features|highlights|capabilities|what(?:'s| is)? (?:inside|in this|it does|you get)/i);
  const usage = grab(/^(usage|quick ?start|getting started|example|run|try it)/i);
  const keys = grab(/shortcut|hotkey|keybinding|keyboard/i);
  const arch = grab(/architecture|structure|how it works|design|layout/i);
  const contrib = grab(/^(contribut|development|how to (contribute|help))/i);
  const translate = grab(/translat|localiz|localis|i18n/i);
  const why = grab(/^(why|motivation|about|rationale|background|the story)/i);
  const s = setup(f);
  const commands = [
    ...groupedCode(grab(/^(install|setup|download|installation|get started)/i), "Installation"),
    ...groupedCode(grab(/^(build|compil|development|developing|from source)|building/i), "Building"),
    ...groupedCode(usage, "Usage"),
  ];
  const archItems = arch ? bullets(arch, 5) : [];
  const archEntries: Entry[] = archItems.map((line) => {
    const m = /^([\w./@-]{1,28})\s*[:—–-]\s*(.+)$/.exec(line);
    return m ? { name: m[1], text: m[2] } : { name: "", text: line };
  });
  const notes = new Map(archEntries.filter((e) => e.name).map((e) => [e.name.replace(/\/+$/, ""), e.text]));
  const tree = treeDiagram(arch ? arch.join("\n") : null) ?? treeDiagram(f.readme) ?? treeFrom(f, notes);
  const hasContributing = f.files.some((n) => /^contributing(\.md)?$/i.test(n));
  const contributing = contrib
    ? firstParagraph(contrib)
    : f.contributingDoc
      ? firstParagraph(sections(f.contributingDoc)[0]?.lines ?? [])
      : hasContributing
        ? "See CONTRIBUTING.md for how to contribute."
        : "";
  return {
    features: feat ? featureGroups(feat) : [],
    commands,
    fallback: s,
    shortcuts: keys ? shortcutsFrom(keys) : [],
    tree,
    text: why ? toMarkdown(why) : "",
    contributing,
    translate: translate ? firstParagraph(translate) : "",
    shots: shotsFrom(f.readme),
  };
}

// Text taken from a README names the repository and its current release outright. Written as tags instead,
// the address survives a rename and the version moves on with every release.
export function tagged<T>(x: T, f: { url: string; release: { tag: string } | null }): T {
  if (Array.isArray(x)) return x.map((v) => tagged(v, f)) as T;
  if (x && typeof x === "object") return Object.fromEntries(Object.entries(x).map(([k, v]) => [k, k === "path" || k === "icon" || k === "image" ? v : tagged(v, f)])) as T;
  if (typeof x !== "string") return x;
  const quote = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  let out = x.replace(new RegExp(`${quote(f.url)}(?=\\.git\\b|[^\\w.-]|\\.?$)`, "gi"), "{{repo_url}}");
  const tag = f.release?.tag;
  if (tag && /\d+\.\d+/.test(tag)) out = out.replace(new RegExp(`(?<![\\w.])${quote(tag)}(?![\\w]|\\.\\d)`, "g"), "{{latest_tag}}");
  return out as T;
}

// A saved setup keeps its own text. Loading a repository fills the cards from the repository once,
// and every later refresh only updates the figures. The result is a v2 card list: the demo project's
// shape, with every card filled from the repository's own files where there is something to fill it with.
export function applyRepo(c: Config, f: RepoFacts, lang: Lang): Config {
  // A repository that already uses an Expressive Readme opens exactly as it was saved.
  if (f.saved) return { ...withDefaults({ ...f.saved, login: f.owner, repoName: f.name, mode: "repo" }, lang) };
  const t = tagged(repoContent(f), f);
  const ru = lang === "ru";
  const base = repoDefaults(f.owner, f.name, lang);
  const dataOf = <T,>(type: CardType): T => ((base.cards ?? []).find((k) => k.type === type)?.data ?? {}) as T;

  const chips: Item[] = [];
  if (f.language) chips.push({ icon: LANG_ICONS[f.language] || "code", label: "{{language}}" });
  if (f.license) chips.push({ icon: "gavel", label: "{{license}}" });
  if (f.release) chips.push({ icon: "sell", label: "{{latest_tag}}" });
  const buttons: { icon: string; label: string; url: string; style: "filled" | "tonal" | "outlined" }[] = [];
  if (f.homepage) buttons.push({ icon: "language", label: ru ? "Сайт" : "Website", url: "{{homepage}}", style: "filled" });
  buttons.push({ icon: "download", label: ru ? "Релизы" : "Releases", url: "{{repo_url}}/releases", style: buttons.length ? "tonal" : "filled" });
  buttons.push({ icon: "bug_report", label: ru ? "Задачи" : "Issues", url: "{{repo_url}}/issues", style: "tonal" });

  // Commands: the sections the README actually has, in the order they appear; the manifest-derived
  // install/build/run steps only as a fallback for repositories that document nothing.
  const cmdGroups: CommandGroup[] = t.commands.length
    ? t.commands
    : (["install", "build", "run"] as const)
        .map((k, n) => ({ label: k === "install" ? (ru ? "Установка" : "Installation") : k === "build" ? (ru ? "Сборка" : "Build") : ru ? "Использование" : "Usage", language: "bash", lines: t.fallback[k] }))
        .filter((g) => g.lines.some((l) => l.trim()));

  const contribCards: InfoCard[] = [];
  if (t.contributing) contribCards.push({ icon: "handshake", title: ru ? "Помочь проекту" : "Contribute", text: t.contributing });
  if (t.translate) contribCards.push({ icon: "translate", title: ru ? "Переводы" : "Translate", text: t.translate });

  const license = dataOf<LicenseData>("license");
  const licenseFile = f.files.find((n) => /^(licen[cs]e|copying)(\.[a-z]+)?$/i.test(n));
  const cards: RepoCard[] = [
    {
      id: "hero",
      type: "hero",
      data: {
        ...dataOf<Config["hero"]>("hero"),
        greeting: "{{owner}} /",
        name: "",
        subtitle: f.description ? "{{description}}" : firstParagraph(sections(f.readme)[0]?.lines ?? [], 140),
        chips: chips.slice(0, 4),
        // The picture is an icon that suits the project; the owner's avatar stays one click away.
        avatarSource: "icon",
        avatarIcon: pickIcon({ name: f.name, text: f.description, fork: false, stars: f.stars, language: f.language, topics: f.topics, url: f.url }),
      },
    },
    { id: "buttons", type: "buttons", data: { ...dataOf<Config["buttons"]>("buttons"), items: buttons } },
    { id: "tiles", type: "tiles", title: defaultTitle("tiles", lang), data: dataOf<TilesData>("tiles") },
    { id: "list", type: "list", title: defaultTitle("list", lang), data: { groups: t.features } },
    ...(parseTodo(f.todo).length ? [{ id: "roadmap", type: "list" as const, title: ru ? "Планы" : "Roadmap", look: { icon: "checklist" }, data: { layout: "checks" as const, source: "todo" as const, files: TODO_FILES.includes(f.todoFile) ? "" : f.todoFile, groups: parseTodo(f.todo) } }] : []),
    ...(t.text ? [{ id: "text", type: "text" as const, title: defaultTitle("text", lang), data: { markdown: t.text } }] : []),
    { id: "gallery", type: "gallery", title: defaultTitle("gallery", lang), data: { caption: "", layout: "carousel" as const, items: t.shots } },
    { id: "commands", type: "commands", title: defaultTitle("commands", lang), data: { caption: "", groups: cmdGroups } },
    // A tree the README drew is the author's; one taken from the file listing is refreshed from the
    // repository on every render until the author edits it by hand.
    { id: "tree", type: "tree", title: defaultTitle("tree", lang), data: { tree: t.tree, source: t.tree ? ("manual" as const) : ("auto" as const) } },
    { id: "shortcuts", type: "shortcuts", title: defaultTitle("shortcuts", lang), data: { items: t.shortcuts } },
    { id: "languages", type: "languages", title: defaultTitle("languages", lang), data: {} },
    { id: "contributing", type: "contributing", title: defaultTitle("contributing", lang), data: { cards: contribCards } },
    { id: "license", type: "license", title: defaultTitle("license", lang), data: f.license ? { name: "{{license}}", text: license.text, ...(licenseFile ? { url: `{{repo_url}}/blob/{{branch}}/${encodeURIComponent(licenseFile)}` } : {}) } : { name: "", text: "" } },
    { id: "socials", type: "socials", hidden: true, data: dataOf<Config["socials"]>("socials") },
  ];
  return { ...c, mode: "repo", login: f.owner, repoName: f.name, order: [], hidden: [], cards };
}
