import { zipSync, strToU8 } from "fflate";
import core from "../render/core-icons.json";
import { fetchRepo, githubKey, outputPath, pickIcons, readme, render, repoData, RepoError, repoFrom, savedConfig, shotPaths, streakOf, TEXT_ICON, usedIcons, type Config, type Data, type Day, type Icons, type Repo, type RepoFacts } from "../render";

// Icons
export const store: Icons = structuredClone(core) as Icons;
let full: Promise<void> | null = null;

export function loadAllIcons() {
  full ??= Promise.all([
    fetch("symbols.json").then((r) => r.json()),
    fetch("brands.json").then((r) => r.json()),
  ])
    .then(([s, b]) => {
      Object.assign(store.symbol, s);
      Object.assign(store.brand, b);
    })
    .catch((e) => {
      full = null; // allow a retry after a transient failure
      throw e;
    });
  return full;
}

export function hasIcon(name: string) {
  if (name.startsWith(TEXT_ICON)) return true;
  return name.startsWith("brand:") ? !!store.brand[name.slice(6)] : !!store.symbol[name];
}

let rendererText = "";
export async function loadRenderer() {
  if (!rendererText) rendererText = await fetch("renderer.mjs").then((r) => r.text());
}

// Demo
function demoDays(): (Day | null)[][] {
  const now = new Date();
  const out: (Day | null)[][] = [];
  const seed = [3, 0, 5, 8, 2, 0, 1, 4, 6, 0, 2, 9, 3, 1, 0, 7, 4, 2, 5, 0, 3];
  const start = new Date(now);
  start.setDate(now.getDate() - now.getDay() - 14);
  for (let w = 0; w < 3; w++) {
    const row: (Day | null)[] = [];
    for (let d = 0; d < 7; d++) {
      const date = new Date(start);
      date.setDate(start.getDate() + w * 7 + d);
      row.push(date > now ? null : { c: seed[w * 7 + d], day: date.getDate(), today: date.toDateString() === now.toDateString() });
    }
    out.push(row);
  }
  return out;
}

function demoSeries(): number[] {
  const out: number[] = [];
  for (let n = 0; n < 366; n++) out.push(n % 11 === 4 ? 0 : Math.max(0, Math.round(3 + 3 * Math.sin(n / 3.1) + 2 * Math.sin(n / 7.3) + (n % 5 === 0 ? 2 : 0))));
  return out;
}

const demoRepos: Repo[] = [
  { name: "pixel-garden", url: "#", text: "A cozy pixel art editor that runs in the browser", fork: false, stars: 64, language: "TypeScript", topics: ["design"] },
  { name: "tiny-weather", url: "#", text: "Minimal weather widget for the desktop", fork: false, stars: 31, language: "Rust", topics: [] },
  { name: "echo-bot", url: "#", text: "Discord bot that plays lo-fi radio", fork: false, stars: 18, language: "Python", topics: ["discord"] },
  { name: "dotfiles", url: "#", text: "Hyprland setup with Material You colors", fork: true, stars: 9, language: "Shell", topics: ["hyprland"] },
];

export const DEMO: Data = {
  stars: 128,
  contributions: 1024,
  repos: 24,
  followers: 56,
  languages: [["TypeScript", 48], ["Python", 22], ["Rust", 14], ["CSS", 9], ["HTML", 7]],
  days: demoDays(),
  series: demoSeries(),
  streak: { current: 4, longest: 23 },
  pins: demoRepos,
  all: demoRepos,
};

export const DEMO_REPO: Data = {
  stars: 64,
  contributions: 0,
  repos: 0,
  followers: 0,
  languages: [["TypeScript", 71], ["CSS", 17], ["HTML", 8], ["JavaScript", 4]],
  days: [],
  series: [],
  streak: { current: 0, longest: 0 },
  pins: [],
  all: [],
  repo: { forks: 8, issues: 3, license: "MIT", release: { tag: "v1.4.0", date: "2026-11-02T09:00:00Z" }, ci: { state: "passing" }, topics: ["pixel-art", "editor", "design"], watchers: 12, size: 2350, language: "TypeScript", updated: "2026-11-20T10:00:00Z" },
};

export const DEMO_TODO = `# TODO

## Next
- [x] Layers and blend modes
- [ ] Animation timeline
- [ ] Export to sprite sheets

## Later
- [ ] Shared palettes
- [ ] Plugins
`;

// GitHub
export class LoadError extends Error {
  reset?: Date;
}

const GH_API = "https://api.github.com";

async function api(path: string) {
  const r = await fetch(`${GH_API}/${path.replace(/^\//, "")}`, {
    headers: { Accept: "application/vnd.github+json" },
  });
  if (r.status === 404) throw new LoadError("notFound");
  if (r.status === 403 || r.status === 429) {
    const e = new LoadError("limit");
    const seconds = Number(r.headers.get("retry-after")) || (Number(r.headers.get("x-ratelimit-reset")) - Date.now() / 1000);
    if (seconds > 0) e.reset = new Date(Date.now() + seconds * 1000);
    throw e;
  }
  if (!r.ok) throw new LoadError("failed");
  return r.json();
}

async function toDataUrl(url: string) {
  try {
    const r = await fetch(url);
    if (!r.ok) return null;
    const blob = await r.blob();
    return await new Promise<string>((res, rej) => {
      const fr = new FileReader();
      fr.onload = () => res(fr.result as string);
      fr.onerror = rej;
      fr.readAsDataURL(blob);
    });
  } catch {
    return null;
  }
}

function daysFromCalendar(cal: Record<string, number>) {
  const now = new Date();
  const today = now.toISOString().slice(0, 10);
  const start = new Date(now);
  start.setDate(now.getDate() - now.getDay() - 14);
  const out: (Day | null)[][] = [];
  for (let w = 0; w < 3; w++) {
    const row: (Day | null)[] = [];
    for (let d = 0; d < 7; d++) {
      const dt = new Date(start);
      dt.setDate(start.getDate() + w * 7 + d);
      const iso = dt.toISOString().slice(0, 10);
      if (dt > now && iso !== today) row.push(null);
      else row.push({ c: cal[iso] || 0, day: dt.getDate(), today: iso === today });
    }
    out.push(row);
  }
  const yearPrefix = `${now.getFullYear()}-`;
  const total = Object.entries(cal)
    .filter(([k]) => k.startsWith(yearPrefix))
    .reduce((sum, [, c]) => sum + c, 0);

  const series: number[] = [];
  for (let back = 365; back >= 0; back--) {
    const d = new Date(now);
    d.setDate(now.getDate() - back);
    const iso = d.toISOString().slice(0, 10);
    if (iso <= today) series.push(cal[iso] || 0);
  }
  return { days: out, total, streak: streakOf(series), series };
}

type Loaded = { data: Data; avatar: string | null; name: string | null; kind: "user" | "org"; stale?: boolean; exact?: boolean };
const cache = new Map<string, Promise<Loaded>>();
const FRESH = 30 * 60 * 1000;

function saved(key: string): { t: number; v: Loaded } | null {
  try {
    const raw = localStorage.getItem(`ep:gh:${key}`);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function save(key: string, v: Loaded) {
  try {
    for (let i = localStorage.length - 1; i >= 0; i--) {
      const k = localStorage.key(i);
      if (k?.startsWith("ep:gh:") && k !== `ep:gh:${key}`) localStorage.removeItem(k);
    }
    localStorage.setItem(`ep:gh:${key}`, JSON.stringify({ t: Date.now(), v }));
  } catch {}
}

export function loadProfile(login: string, force = false): Promise<Loaded> {
  const key = login.toLowerCase();
  const hit = saved(key);
  if (!force && hit && Date.now() - hit.t < FRESH) return Promise.resolve(hit.v);
  if (!cache.has(key) || force) {
    const p = fetchProfile(login).then(
      (v) => {
        save(key, v);
        return v;
      },
      (e) => {
        cache.delete(key);
        if (e instanceof LoadError && e.message === "limit" && hit) return { ...hit.v, stale: true };
        throw e;
      },
    );
    cache.set(key, p);
  }
  return cache.get(key)!;
}

// Repository mode: the same cache and rate limit handling as profiles, under its own keys.
type LoadedRepo = { data: Data; avatar: string | null; facts: RepoFacts; stale?: boolean };
const repoCache = new Map<string, Promise<LoadedRepo>>();

function savedRepo(key: string): { t: number; v: LoadedRepo } | null {
  try {
    const raw = localStorage.getItem(`ep:repo:${key}`);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function saveRepo(key: string, v: LoadedRepo) {
  try {
    for (let i = localStorage.length - 1; i >= 0; i--) {
      const k = localStorage.key(i);
      if (k?.startsWith("ep:repo:") && k !== `ep:repo:${key}`) localStorage.removeItem(k);
    }
    localStorage.setItem(`ep:repo:${key}`, JSON.stringify({ t: Date.now(), v }));
  } catch {}
}

const REPO_ERRORS = { badInput: "badRepo", notFound: "notFoundRepo", limit: "limit", failed: "failedRepo" } as const;

// A token unlocks private repositories. It is never written into the cache: the cache key only marks
// whether the fetch was authenticated, so a public answer is never served to an authenticated load and
// the other way around.
export function loadRepo(input: string, force = false, token = ""): Promise<LoadedRepo> {
  const key = input.trim().toLowerCase();
  const ck = token ? `${key}#auth` : key;
  const hit = savedRepo(ck);
  if (!force && hit && Date.now() - hit.t < FRESH) return Promise.resolve(hit.v);
  if (!repoCache.has(ck) || force) {
    const p = fetchRepo(input, token || undefined).then(
      async (facts) => {
        const v: LoadedRepo = { data: repoData(facts), avatar: facts.avatarUrl ? await toDataUrl(facts.avatarUrl) : null, facts };
        saveRepo(ck, v);
        return v;
      },
      (e) => {
        repoCache.delete(ck);
        if (e instanceof RepoError) {
          if (e.code === "limit" && hit) return { ...hit.v, stale: true };
          const err = new LoadError(REPO_ERRORS[e.code]);
          err.reset = e.reset;
          throw err;
        }
        throw e;
      },
    );
    repoCache.set(ck, p);
  }
  return repoCache.get(ck)!;
}

// Gallery shots that name a repository path. The browser fetches them (with the token for private
// repositories), shrinks them and turns them into data URLs for the preview; the setup keeps the paths.
// The CLI and CI do the same from a checkout.
const SHOT_MAX = 3_000_000;

function toData(blob: Blob): Promise<string> {
  return new Promise((res, rej) => {
    const fr = new FileReader();
    fr.onload = () => res(String(fr.result));
    fr.onerror = () => rej(fr.error);
    fr.readAsDataURL(blob);
  });
}

async function shrinkShot(blob: Blob): Promise<string | null> {
  // A small GIF is kept as it is, so it keeps moving.
  if (blob.type === "image/gif" && blob.size <= 1_500_000) return toData(blob);
  if (blob.size > SHOT_MAX) return null;
  try {
    const bmp = await createImageBitmap(blob);
    const scale = Math.min(1, 960 / (bmp.width || 960));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round((bmp.width || 960) * scale));
    canvas.height = Math.max(1, Math.round((bmp.height || 600) * scale));
    canvas.getContext("2d")!.drawImage(bmp, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL("image/jpeg", 0.8);
  } catch {
    return toData(blob);
  }
}

// A text file of the repository as it is now; null when there is none.
export async function fetchText(f: { owner: string; name: string; branch: string }, path: string, token = ""): Promise<string | null> {
  const full = `${encodeURIComponent(f.owner)}/${encodeURIComponent(f.name)}/${encodeURIComponent(f.branch)}/${path.split("/").map(encodeURIComponent).join("/")}`;
  const r = await fetch(`https://raw.githubusercontent.com/${full}`, { cache: "no-cache", ...(token ? { headers: { Authorization: `Bearer ${token}` } } : {}) });
  return r.ok ? r.text() : null;
}

export async function fetchShotImages(c: Config, f: { owner: string; name: string; branch: string }, token = ""): Promise<Record<string, string>> {
  const out: Record<string, string> = {};
  await Promise.all(
    shotPaths(c).map(async (path) => {
      try {
        const headers: Record<string, string> = {};
        if (token) headers.Authorization = `Bearer ${token}`;
        const r = await fetch(`https://raw.githubusercontent.com/${encodeURIComponent(f.owner)}/${encodeURIComponent(f.name)}/${encodeURIComponent(f.branch)}/${path}`, { headers });
        if (!r.ok) return;
        const image = await shrinkShot(await r.blob());
        if (image) out[path] = image;
      } catch {}
    }),
  );
  return out;
}

// The README a profile already has. Read from raw.githubusercontent.com, so it does not count against the API limit.
export async function existingProfile(login: string, org: boolean): Promise<{ saved: Config | null; readme: string }> {
  const repo = org ? ".github" : encodeURIComponent(login);
  const base = `https://raw.githubusercontent.com/${encodeURIComponent(login)}/${repo}/HEAD/${org ? "profile/" : ""}`;
  const text = async (file: string) => {
    try {
      const r = await fetch(base + file);
      return r.ok ? await r.text() : null;
    } catch {
      return null;
    }
  };
  const saved = savedConfig(await text("profile.json"));
  return { saved, readme: saved ? "" : ((await text("README.md")) ?? "") };
}

async function fetchProfile(login: string): Promise<Loaded> {
  const name = encodeURIComponent(login);
  const user = await api(`users/${name}`);
  const org = user.type === "Organization";
  const projects: any[] = await api(org ? `orgs/${name}/repos?per_page=100&sort=updated&type=public` : `users/${name}/repos?per_page=100&sort=updated&type=owner`);

  const langResults = await Promise.all(
    projects.slice(0, 30).map(async (r) => (r.fork ? {} : await api(`repos/${name}/${encodeURIComponent(r.name)}/languages`).catch(() => ({})))),
  );

  const langSum: Record<string, number> = {};
  for (const l of langResults) {
    for (const [k, v] of Object.entries(l as Record<string, number>)) langSum[k] = (langSum[k] ?? 0) + v;
  }
  if (!Object.keys(langSum).length) {
    for (const r of projects) if (r.language) langSum[r.language] = (langSum[r.language] ?? 0) + 1;
  }

  const all: Repo[] = projects.map((r, idx) => ({
    name: r.name,
    url: r.html_url,
    text: (r.description || "").trim(),
    fork: !!r.fork,
    stars: r.stargazers_count || 0,
    language: r.language || Object.entries(langResults[idx] || {}).sort((a, b) => (b[1] as number) - (a[1] as number))[0]?.[0] || null,
    topics: r.topics || [],
  }));

  const own = all.filter((r) => !r.fork);
  const pins = [...own].sort((a, b) => b.stars - a.stars).slice(0, 6); // same count as the CLI, so the preview matches the README
  // GitHub has no public REST contribution calendar; exact stats come from the first Actions run.
  const { days, total, streak, series } = daysFromCalendar({});
  const data: Data = {
    stars: own.reduce((a, r) => a + r.stars, 0),
    contributions: total,
    repos: own.length,
    followers: user.followers || 0,
    languages: Object.entries(langSum).sort((a, b) => (b[1] as number) - (a[1] as number)).slice(0, 7),
    days,
    series,
    streak,
    pins,
    all,
  };
  const avatar = user.avatar_url ? await toDataUrl(user.avatar_url) : null;
  const exact = await actionData(login, org);
  if (exact) {
    data.pins = exact.pins ?? data.pins;
    data.languages = exact.languages ?? data.languages;
    data.contributions = exact.contributions ?? data.contributions;
    data.stars = exact.stars ?? data.stars;
    data.streak = exact.streak ?? data.streak;
    data.days = exact.days ?? data.days;
    data.series = exact.series ?? data.series;
  }
  return { data, avatar, name: user.name || null, kind: org ? "org" : "user", exact: !!exact };
}

// GitHub repositories known by address, and the public ones of an account. Both are kept for a while, because
// GitHub answers only so many questions an hour.
const LINKED = "ep:linked";
type Kept = Record<string, { t: number; v: Repo }>;
const kept = (): Kept => {
  try {
    return JSON.parse(localStorage.getItem(LINKED) ?? "{}") as Kept;
  } catch {
    return {};
  }
};
const keep = (list: [string, Repo][]) => {
  try {
    const all = Object.entries({ ...kept(), ...Object.fromEntries(list.map(([k, v]) => [k, { t: Date.now(), v }])) });
    localStorage.setItem(LINKED, JSON.stringify(Object.fromEntries(all.sort((a, b) => b[1].t - a[1].t).slice(0, 60))));
  } catch {}
};

export async function fetchLinked(keys: string[]): Promise<Record<string, Repo>> {
  const old = kept();
  const found = await Promise.all(keys.map(async (k): Promise<[string, Repo | undefined]> => {
    if (old[k] && Date.now() - old[k].t < FRESH) return [k, old[k].v];
    const v = await api(`repos/${k}`).then(repoFrom).catch(() => undefined);
    if (v) keep([[k, v]]);
    return [k, v ?? old[k]?.v];
  }));
  return Object.fromEntries(found.filter((x): x is [string, Repo] => !!x[1]));
}

export const keepLinked = (repo: Repo) => {
  const key = githubKey(repo.url);
  if (key) keep([[key, repo]]);
};

const owners = new Map<string, Promise<Repo[]>>();

export function ownerRepos(owner: string): Promise<Repo[]> {
  const key = owner.toLowerCase();
  let hit = owners.get(key);
  if (!hit) {
    hit = api(`users/${key}/repos?per_page=100&sort=pushed`).then((list: Parameters<typeof repoFrom>[0][]) => list.map(repoFrom).sort((a, b) => b.stars - a.stars));
    owners.set(key, hit);
    // An account that is not there stays an answer; anything else may go better next time.
    hit.catch((e) => !(e instanceof LoadError && e.message === "notFound") && owners.delete(key));
  }
  return hit;
}

async function actionData(login: string, org: boolean): Promise<Partial<Data> | null> {
  try {
    const name = encodeURIComponent(login);
    const path = org ? `${name}/.github/main/profile/.profile/data.json` : `${name}/${name}/main/.profile/data.json`;
    const r = await fetch(`https://raw.githubusercontent.com/${path}`);
    if (!r.ok) return null;
    const j = await r.json();
    return Array.isArray(j.pins) ? j : null;
  } catch {
    return null;
  }
}

// GitHub Actions
// The commit step all workflows share. It pushes with the deploy key when the repository has one, and as
// github-actions[bot] otherwise. Where the rules of the branch refuse both, it opens a pull request, or brings the
// one that is still open up to date. Only a push with a key would start other workflows, so only that skips them.
const commitStep = (paths: string, message: string, when = "") => `      - name: Commit
${when ? `        if: ${when}\n` : ""}        env:
          DEPLOY_KEY: \${{ secrets.README_DEPLOY_KEY }}
          GH_TOKEN: \${{ secrets.GITHUB_TOKEN }}
          BRANCH: \${{ github.ref_name }}
          MESSAGE: ${message}
        run: |
          git config user.name "github-actions[bot]"
          git config user.email "41898282+github-actions[bot]@users.noreply.github.com"
          git add -A ${paths}
          if git diff --cached --quiet; then
            echo "No changes to commit."
            exit 0
          fi
          REMOTE=origin
          SKIP=""
          if [ -n "$DEPLOY_KEY" ]; then
            install -m 700 -d ~/.ssh
            (umask 077; printf '%s\\n' "$DEPLOY_KEY" > "$RUNNER_TEMP/readme_key")
            curl -fsSL https://api.github.com/meta | jq -r '.ssh_keys[] | "github.com " + .' >> ~/.ssh/known_hosts
            export GIT_SSH_COMMAND="ssh -i $RUNNER_TEMP/readme_key -o IdentitiesOnly=yes"
            REMOTE="git@github.com:$GITHUB_REPOSITORY.git"
            SKIP=" [skip ci]"
          fi
          git commit -m "$MESSAGE$SKIP"
          if git push "$REMOTE" "HEAD:refs/heads/$BRANCH"; then exit 0; fi
          # Somebody else may have pushed in the meantime.
          if git pull --rebase origin "$BRANCH" && git push "$REMOTE" "HEAD:refs/heads/$BRANCH"; then exit 0; fi
          git rebase --abort 2>/dev/null || true
          echo "The rules of $BRANCH do not allow this push, so the update goes into a pull request."
          git commit --amend -m "$MESSAGE"
          UPDATE=expressive-readme/update
          git push --force origin "HEAD:refs/heads/$UPDATE"
          if [ -n "$(gh pr list --head "$UPDATE" --base "$BRANCH" --state open --json number --jq '.[].number')" ]; then
            echo "The open pull request is up to date."
          elif ! gh pr create --head "$UPDATE" --base "$BRANCH" --title "$MESSAGE" --body "New figures for the README. This pull request is kept up to date until it is merged."; then
            echo "::error title=README not updated::The rules of $BRANCH block the push and workflows may not open pull requests. Turn on 'Allow GitHub Actions to create and approve pull requests' under Settings, Actions, General, or install again from the site and choose a deploy key."
            exit 1
          fi
`;

const WORKFLOW = `name: Update profile

on:
  schedule:
    - cron: "0 4 * * *"
  workflow_dispatch:
  push:
    branches: [main]
    paths:
      - profile.json
      - .profile/icons.json
      - .github/workflows/update.yml

permissions:
  contents: write
  pull-requests: write

jobs:
  update:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 20
      - name: Render
        if: \${{ hashFiles('profile.json') != '' }}
        env:
          GITHUB_TOKEN: \${{ secrets.GITHUB_TOKEN }}
        run: |
          if [ -f .profile/render.mjs ]; then
            node .profile/render.mjs
          else
            node action/render.mjs
          fi
${commitStep("assets README.md .profile", "Update profile stats", "${{ hashFiles('profile.json') != '' }}")}`;

// Same daily refresh for <org>/.github. The renderer lives at the repository root and works inside profile/.
const WORKFLOW_ORG = `name: Update profile

on:
  schedule:
    - cron: "0 4 * * *"
  workflow_dispatch:
  push:
    branches: [main]
    paths:
      - profile/profile.json
      - profile/.profile/icons.json
      - .github/workflows/update.yml

permissions:
  contents: write
  pull-requests: write

jobs:
  update:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 20
      - name: Render
        if: \${{ hashFiles('profile/profile.json') != '' }}
        env:
          GITHUB_TOKEN: \${{ secrets.GITHUB_TOKEN }}
        run: node .profile/render.mjs
${commitStep("profile", "Update profile stats", "${{ hashFiles('profile/profile.json') != '' }}")}`;

// A repository README refreshes its figures the same way. Everything it generates sits in .readme/, apart from README.md.
// The workflow also updates the local renderer from upstream so fixes propagate automatically.
const WORKFLOW_REPO = `name: Update README

on:
  schedule:
    - cron: "0 4 * * *"
  workflow_dispatch:
  push:
    branches: [main, master]
    paths:
      - .readme/readme.json
      - .readme/icons.json
      - .github/workflows/update-readme.yml
      - "**/TODO*"
      - "**/ROADMAP*"
      - "**/todo*"
      - "**/roadmap*"

permissions:
  contents: write
  pull-requests: write

jobs:
  update:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 20
      - name: Update renderer from upstream
        run: |
          curl -fsSL https://raw.githubusercontent.com/m-uvex/expressive-readme/main/action/render.mjs -o .readme/render.mjs
      - name: Render
        env:
          GITHUB_TOKEN: \${{ secrets.GITHUB_TOKEN }}
        run: node .readme/render.mjs
${commitStep("README.md .readme", "Update README stats")}`;

// Organization profiles: <org>/.github, with the generated files under profile/.
export function repoFiles(c: Config, d: Data, avatar: string | null) {
  const svgs = render(c, d, store, avatar, undefined, true);
  const files: Record<string, string> = {};
  for (const [path, svg] of Object.entries(svgs)) files[outputPath(c, path)] = svg;
  files["README.md"] = readme(c, d, svgs);
  // A card list is the v2 setup format.
  const out = c.cards ? { ...c, version: 2 as const } : c;
  files[".readme/readme.json"] = JSON.stringify(out, null, 2) + "\n";
  files[".readme/icons.json"] = JSON.stringify(pickIcons(store, usedIcons(c, d)));
  if (!rendererText) throw new Error("Renderer not loaded");
  files[".readme/render.mjs"] = rendererText;
  files[".github/workflows/update-readme.yml"] = WORKFLOW_REPO;
  return files;
}

export function profileFiles(c: Config, d: Data, avatar: string | null) {
  if (c.mode === "repo") return repoFiles(c, d, avatar);
  const org = c.kind === "org";
  const at = (path: string) => (org ? `profile/${path}` : path);
  const svgs = render(c, d, store, avatar, undefined, true);
  const files: Record<string, string> = {};
  for (const [path, svg] of Object.entries(svgs)) files[at(path)] = svg;
  files[at("README.md")] = readme(c, d, svgs);
  files[at("profile.json")] = JSON.stringify(c, null, 2) + "\n";
  files[at(".profile/icons.json")] = JSON.stringify(pickIcons(store, usedIcons(c, d)));
  if (!rendererText) throw new Error("Renderer not loaded");
  files[".profile/render.mjs"] = rendererText;
  files[".github/workflows/update.yml"] = org ? WORKFLOW_ORG : WORKFLOW;
  return files;
}

export const PROFILE_REPO = (login: string, org: boolean) => (org ? ".github" : login);

export async function buildZip(c: Config, d: Data, avatar: string | null) {
  await loadRenderer();
  const files: Record<string, Uint8Array> = {};
  for (const [path, text] of Object.entries(profileFiles(c, d, avatar))) files[path] = strToU8(text);
  const zip = zipSync(files, { level: 9 });
  const url = URL.createObjectURL(new Blob([zip], { type: "application/zip" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = c.mode === "repo" ? `${c.login}-${c.repoName}-readme.zip` : `${c.login}-github-profile.zip`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}
