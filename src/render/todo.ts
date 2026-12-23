import { allSections, mapSections } from "./cards";
import type { Config, Group, Item, ListData } from "./types";

// Roadmaps written as to-do files. The checkboxes of TODO.md become the items of a list card.

// Where a repository usually keeps one, in the order they are tried.
export const TODO_FILES = ["TODO.md", "ROADMAP.md", "todo.md", "roadmap.md", "Todo.md", "Roadmap.md", "TODO", "docs/TODO.md", "docs/ROADMAP.md", "docs/todo.md", "docs/roadmap.md", ".github/TODO.md"];

const MOST = 40;
const DONE_TITLE = /^(done|completed?|finished|shipped|released|готово|сделано|выполнено|завершено)\b/i;
const FILE_TITLE = /^(to-?\s?do(\s+list)?|roadmap|tasks|план(ы)?|задачи)\s*$/i;

const tidy = (s: string) =>
  s
    .replace(/<!--.*?-->/g, "")
    .replace(/<[^>]+>/g, "")
    .replace(/~~/g, "")
    .replace(/__([^_]+)__/g, "**$1**")
    .replace(/\s+/g, " ")
    .trim();

export function parseTodo(md: string): Group[] {
  const groups: Group[] = [];
  let group: Group | null = null;
  let finished = false;
  let fence = false;
  let item: (Item & { indent: number; steps: number; ready: number }) | null = null;
  const into = () => (group ??= (groups.push({ title: "", items: [] }), groups[groups.length - 1]));
  for (const line of md.replace(/<!--[\s\S]*?-->/g, "").replace(/\t/g, "    ").split(/\r?\n/)) {
    if (/^\s*(```|~~~)/.test(line)) fence = !fence;
    if (fence) continue;
    const head = /^#{1,6}\s+(.*?)\s*#*\s*$/.exec(line);
    if (head) {
      const title = tidy(head[1]);
      item = null;
      finished = DONE_TITLE.test(title.replace(/^[^\p{L}]+/u, ""));
      group = null;
      if (!FILE_TITLE.test(title)) into().title = title;
      continue;
    }
    const m = /^(\s*)(?:[-*+]|\d+[.)])\s+(?:\[([ xX~/-]?)\]\s*)?(.*)$/.exec(line);
    if (!m) {
      if (!line.trim()) continue;
      // Indented words under an item go on with it.
      if (item && !item.text && /^\s{2,}\S/.test(line)) item.text = tidy(line);
      continue;
    }
    const label = tidy(m[3]);
    if (!label) continue;
    const done = m[2] === undefined ? finished || /^~~.*~~$/.test(m[3].trim()) : /x/i.test(m[2]);
    const indent = m[1].length;
    if (item && indent > item.indent + 1) {
      item.steps++;
      if (done) item.ready++;
      continue;
    }
    item = { icon: "check", label, done, indent, steps: 0, ready: 0 };
    into().items.push(item);
  }
  let left = MOST;
  return groups
    .map((g) => ({
      title: g.title,
      items: (g.items as (Item & { steps: number; ready: number })[]).map((x) => {
        const text = x.text || (x.steps ? `${x.ready} / ${x.steps}` : "");
        return { icon: x.icon, label: x.label, ...(text ? { text } : {}), ...(x.done ? { done: true } : {}) };
      }),
    }))
    .filter((g) => g.items.length)
    .map((g) => {
      const items = g.items.slice(0, left);
      left -= items.length;
      return { ...g, items };
    })
    .filter((g) => g.items.length);
}

const wanted = (x: ListData) => (x.files ?? "").split(",").map((f) => f.trim().replace(/^\.?\//, "")).filter((f) => f && !f.split("/").includes(".."));

export const followsTodo = (c: Config) => allSections(c, "list").some((x) => (x.data as ListData).source === "todo");

// The items each file holds, by path. Files that were looked for and not found are in it with no items.
export type Todos = Map<string, Group[]>;

export async function readTodos(c: Config, read: (path: string) => Promise<string | null> | string | null): Promise<Todos> {
  const seen: Todos = new Map();
  for (const x of allSections(c, "list")) {
    const data = x.data as ListData;
    if (data.source !== "todo") continue;
    const own = wanted(data);
    for (const path of own.length ? own : TODO_FILES) {
      if (!seen.has(path)) seen.set(path, parseTodo((await read(path)) ?? ""));
      if (!own.length && seen.get(path)!.length) break;
    }
  }
  return seen;
}

// The files a card takes its items from, out of the ones that were read.
export function todoSources(data: ListData, seen: Todos): string[] {
  const own = wanted(data);
  if (own.length) return own.filter((path) => seen.get(path)?.length);
  const first = TODO_FILES.find((path) => seen.get(path)?.length);
  return first ? [first] : [];
}

// Puts the items into the roadmap cards. A file that is missing or empty leaves the card with what it had.
export const putTodos = (c: Config, seen: Todos): Config =>
  mapSections<ListData>(c, "list", (data) => {
    if (data.source !== "todo") return data;
    const groups = todoSources(data, seen).flatMap((path) => seen.get(path)!);
    if (!groups.length) return data;
    const kept = data.hideDone ? groups.map((g) => ({ ...g, items: g.items.filter((it) => !it.done) })).filter((g) => g.items.length) : groups;
    return JSON.stringify(kept) !== JSON.stringify(data.groups) ? { ...data, groups: kept } : data;
  });

export const withTodos = async (c: Config, read: (path: string) => Promise<string | null> | string | null): Promise<Config> => (followsTodo(c) ? putTodos(c, await readTodos(c, read)) : c);
