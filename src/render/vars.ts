import { bytes } from "./tiles";
import { fmt } from "./tiles";
import type { Config, Data, Mode } from "./types";

// Text variables: {{token}} inside any text field, replaced at render time in the app, the CLI and CI.
// The config keeps the tokens; unknown tokens stay literal, missing values use the same fallbacks as the tiles.

export type Vars = Record<string, string>;

export interface Token {
  name: string;
  label: [string, string]; // English, Russian
}
export interface TokenGroup {
  id: "repo" | "release" | "numbers" | "profile";
  label: [string, string];
  tokens: Token[];
}

const T = (name: string, en: string, ru: string): Token => ({ name, label: [en, ru] });

export const TOKEN_GROUPS: TokenGroup[] = [
  {
    id: "repo",
    label: ["Repository", "Репозиторий"],
    tokens: [
      T("repo", "Repository name", "Название репозитория"),
      T("owner", "Owner", "Владелец"),
      T("repo_url", "Repository link", "Ссылка на репозиторий"),
      T("description", "Description", "Описание"),
      T("homepage", "Website", "Сайт"),
      T("language", "Main language", "Основной язык"),
      T("license", "License", "Лицензия"),
      T("branch", "Default branch", "Основная ветка"),
      T("topics", "Topics", "Темы"),
      T("size", "Repository size", "Размер"),
      T("updated", "Last push date", "Дата последнего пуша"),
    ],
  },
  {
    id: "release",
    label: ["Release and build", "Релиз и сборка"],
    tokens: [
      T("latest_tag", "Latest release tag", "Тег последнего релиза"),
      T("version", "Version without the v", "Версия без v"),
      T("release_date", "Release date", "Дата релиза"),
      T("release_url", "Latest release link", "Ссылка на последний релиз"),
      T("build_state", "Build state", "Состояние сборки"),
    ],
  },
  {
    id: "numbers",
    label: ["Numbers", "Числа"],
    tokens: [T("stars", "Stars", "Звёзды"), T("forks", "Forks", "Форки"), T("issues", "Open issues", "Открытые задачи"), T("watchers", "Watchers", "Наблюдатели"), T("year", "Current year", "Текущий год")],
  },
  {
    id: "profile",
    label: ["Profile", "Профиль"],
    tokens: [
      T("login", "GitHub username", "Ник на GitHub"),
      T("contributions", "Contributions this year", "Вклады за год"),
      T("repos", "Public repositories", "Публичные репозитории"),
      T("followers", "Followers", "Подписчики"),
      T("streak", "Current streak", "Текущая серия"),
      T("longest", "Longest streak", "Самая длинная серия"),
    ],
  },
];

// The tags that mean something in a mode: a repository has no streak, a profile has no release.
export const tokenGroups = (mode?: Mode): TokenGroup[] =>
  mode === "repo" ? TOKEN_GROUPS.filter((g) => g.id !== "profile") : [{ ...TOKEN_GROUPS[3], tokens: [...TOKEN_GROUPS[3].tokens, ...TOKEN_GROUPS[0].tokens.filter((x) => x.name === "language")] }, { ...TOKEN_GROUPS[2], tokens: TOKEN_GROUPS[2].tokens.filter((x) => x.name === "stars" || x.name === "year") }];

export function varsOf(c: Config, d: Data): Vars {
  const r = d.repo;
  const repoMode = c.mode === "repo";
  const url = repoMode && c.repoName ? `https://github.com/${c.login}/${c.repoName}` : `https://github.com/${c.login}`;
  return {
    owner: c.login,
    repo: c.repoName ?? "",
    repo_url: r?.url || url,
    description: r?.description ?? "",
    branch: r?.branch || "main",
    homepage: r?.homepage ?? "",
    topics: (r?.topics ?? []).join(", "),
    version: (r?.release?.tag ?? "–").replace(/^v(?=\d)/i, ""),
    release_url: `${r?.url || url}/releases/latest`,
    year: String(new Date().getUTCFullYear()),
    login: c.login,
    stars: fmt(d.stars),
    contributions: fmt(d.contributions),
    repos: fmt(d.repos),
    followers: fmt(d.followers),
    streak: String(d.streak.current),
    longest: String(d.streak.longest),
    forks: fmt(r?.forks ?? 0),
    issues: fmt(r?.issues ?? 0),
    watchers: fmt(r?.watchers ?? 0),
    license: r?.license || "–",
    language: r?.language || d.languages[0]?.[0] || "–",
    size: r?.size ? bytes(r.size) : "–",
    updated: r?.updated ? r.updated.slice(0, 10) : "–",
    latest_tag: r?.release?.tag ?? "–",
    release_date: r?.release?.date ? r.release.date.slice(0, 10) : "–",
    build_state: r?.ci?.state ?? "–",
  };
}

// {{latest_tag}} or, with words for when there is no value yet, {{latest_tag|unreleased}}.
const TOKEN = "\\{\\{\\s*([A-Za-z_][A-Za-z0-9_]*)\\s*(?:\\|([^{}]*))?\\}\\}";

export const hasVars = (s: string) => new RegExp(TOKEN).test(s);

export function resolveText(s: string, vars: Vars) {
  if (!s.includes("{{")) return s;
  return s.replace(new RegExp(TOKEN, "g"), (whole, token: string, fallback?: string) => {
    if (!Object.hasOwn(vars, token)) return whole;
    const v = vars[token];
    return fallback !== undefined && (v === "" || v === "–") ? fallback.trim() : v;
  });
}

// Text cut into plain stretches and tags, for showing which words are filled in.
export function splitText(s: string, vars: Vars): { text: string; tag?: string; known?: boolean }[] {
  const out: { text: string; tag?: string; known?: boolean }[] = [];
  let at = 0;
  for (const m of s.matchAll(new RegExp(TOKEN, "g"))) {
    if (m.index > at) out.push({ text: s.slice(at, m.index) });
    out.push({ text: resolveText(m[0], vars), tag: m[1], known: Object.hasOwn(vars, m[1]) });
    at = m.index + m[0].length;
  }
  if (at < s.length) out.push({ text: s.slice(at) });
  return out;
}

// A deep copy with every string resolved. Strings without tokens pass through untouched.
export function resolveConfig<T>(x: T, vars: Vars): T {
  if (typeof x === "string") return resolveText(x, vars) as T;
  if (Array.isArray(x)) return x.map((v) => resolveConfig(v, vars)) as unknown as T;
  if (x && typeof x === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(x)) out[k] = resolveConfig(v, vars);
    return out as T;
  }
  return x;
}
