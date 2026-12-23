import type { Config, Mode } from "../render";

// Every repository and profile keeps its own setup in this browser. Pictures make setups large, so they
// live in IndexedDB; a copy in memory answers at once, and localStorage steps in where there is no database.
export interface Save {
  key: string;
  config: Config;
  at: number; // when it was last changed
  copy?: boolean; // set aside when something else took its place
}

const DB = "expressive-readme";
const STORE = "setups";
const PREFIX = "ep:save:";
const OLD = { profile: "ep:config", repo: "ep:config:repo" } as const;

const saves = new Map<string, Save>();
let db: IDBDatabase | null = null;

export const addressOf = (c: Config) => (c.mode === "repo" ? `${c.login}/${c.repoName ?? ""}` : c.login);
export const saveKey = (mode: Mode, address: string) => `${mode}:${address.trim().toLowerCase()}`;
export const keyOf = (c: Config) => saveKey(c.mode === "repo" ? "repo" : "profile", addressOf(c));

const parse = <T,>(text: string | null): T | null => {
  try {
    return text ? (JSON.parse(text) as T) : null;
  } catch {
    return null;
  }
};

const open = () =>
  new Promise<IDBDatabase | null>((done) => {
    // A browser that never answers must not keep the app from starting.
    const late = setTimeout(() => done(null), 3000);
    const end = (v: IDBDatabase | null) => {
      clearTimeout(late);
      done(v);
    };
    try {
      const r = indexedDB.open(DB, 1);
      r.onupgradeneeded = () => r.result.createObjectStore(STORE, { keyPath: "key" });
      r.onsuccess = () => end(r.result);
      r.onerror = () => end(null);
    } catch {
      end(null);
    }
  });

function put(save: Save, stored?: () => void) {
  const plain = () => {
    try {
      localStorage.setItem(PREFIX + save.key, JSON.stringify(save));
      stored?.();
    } catch {}
  };
  if (!db) return plain();
  try {
    const tx = db.transaction(STORE, "readwrite");
    tx.objectStore(STORE).put(save);
    tx.oncomplete = () => {
      localStorage.removeItem(PREFIX + save.key);
      stored?.();
    };
    tx.onabort = plain;
  } catch {
    plain();
  }
}

// Runs once, before the app is drawn.
export async function openSaves() {
  db = await open();
  if (db) {
    const all = await new Promise<Save[]>((done) => {
      const r = db!.transaction(STORE).objectStore(STORE).getAll();
      r.onsuccess = () => done(r.result as Save[]);
      r.onerror = () => done([]);
    });
    for (const x of all) saves.set(x.key, x);
  }
  for (const name of Object.keys(localStorage).filter((k) => k.startsWith(PREFIX))) {
    const x = parse<Save>(localStorage.getItem(name));
    if (x?.config && x.at > (saves.get(x.key)?.at ?? 0)) {
      saves.set(x.key, x);
      if (db) put(x);
    }
  }
  // The single setup per mode that earlier versions kept.
  for (const mode of ["profile", "repo"] as const) {
    const config = parse<Config>(localStorage.getItem(OLD[mode]));
    if (!config?.login) continue;
    const save = { key: keyOf({ ...config, mode }), config: { ...config, mode }, at: Date.now() };
    if (!saves.has(save.key)) {
      saves.set(save.key, save);
      if (!localStorage.getItem(`ep:last:${mode}`)) setLast(mode, save.key);
    }
    put(saves.get(save.key)!, () => localStorage.removeItem(OLD[mode]));
  }
}

export const getSave = (key: string) => saves.get(key) ?? null;
export const listSaves = () => [...saves.values()].sort((a, b) => b.at - a.at);

// Opening a setup without changing it does not count as an edit, so the order in the list stays.
export function save(config: Config) {
  const key = keyOf(config);
  const had = saves.get(key);
  if (had && (had.config === config || JSON.stringify(had.config) === JSON.stringify(config))) return;
  const next = { key, config, at: Date.now() };
  saves.set(key, next);
  put(next);
}

export function dropSave(key: string) {
  saves.delete(key);
  localStorage.removeItem(PREFIX + key);
  try {
    db?.transaction(STORE, "readwrite").objectStore(STORE).delete(key);
  } catch {}
}

// Sets the current setup of an address aside before another one is written over it.
export function setAside(key: string, instead?: Config) {
  const had = saves.get(key);
  if (!had || (instead && JSON.stringify(had.config) === JSON.stringify(instead))) return;
  const next = { ...had, key: `${key}~`, copy: true };
  saves.set(next.key, next);
  put(next);
}

// The setup each mode had open last.
export type View = Mode | "private";
export const lastKey = (mode: View) => parse<string>(localStorage.getItem(`ep:last:${mode}`));
export function setLast(mode: View, key: string) {
  try {
    localStorage.setItem(`ep:last:${mode}`, JSON.stringify(key));
  } catch {}
}

// Which of the saved repositories are private, so that they open with the token.
const PRIVATE = "ep:privateRepos";
const privates = () => parse<string[]>(localStorage.getItem(PRIVATE)) ?? [];
export const isPrivate = (key: string) => privates().includes(key.replace(/~$/, ""));
export function setPrivate(key: string, on: boolean) {
  if (isPrivate(key) === on) return;
  try {
    localStorage.setItem(PRIVATE, JSON.stringify(on ? [...privates(), key] : privates().filter((x) => x !== key)));
  } catch {}
}
