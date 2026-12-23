import type { Config, Data, Lang, ShapeName, Tile, TileKind } from "./types";

// Stat cards are built from tiles. A kind picks the number; a custom tile carries its own text.
export const TILE_KINDS: TileKind[] = ["stars", "contributions", "repos", "followers", "streak", "longest", "forks", "issues", "release", "watchers", "license", "language", "size", "updated", "custom"];

export const TILE_META: Record<TileKind, { icon: string; shape: ShapeName; label: [string, string] }> = {
  stars: { icon: "star", shape: "cookie", label: ["Stars earned", "Звёзд получено"] },
  contributions: { icon: "commit", shape: "clover", label: ["Contributions this year", "Вкладов за год"] },
  repos: { icon: "book_2", shape: "sunny", label: ["Public projects", "Публичных проектов"] },
  followers: { icon: "group", shape: "flower", label: ["Followers", "Подписчиков"] },
  streak: { icon: "local_fire_department", shape: "sunny", label: ["Current streak", "Текущая серия"] },
  longest: { icon: "trophy", shape: "flower", label: ["Longest this year", "Рекорд за год"] },
  forks: { icon: "fork_right", shape: "clover", label: ["Forks", "Форков"] },
  issues: { icon: "bug_report", shape: "sunny", label: ["Open issues", "Открытых задач"] },
  release: { icon: "sell", shape: "flower", label: ["Latest release", "Последний релиз"] },
  watchers: { icon: "visibility", shape: "cookie", label: ["Watchers", "Наблюдателей"] },
  license: { icon: "gavel", shape: "clover", label: ["License", "Лицензия"] },
  language: { icon: "code", shape: "sunny", label: ["Main language", "Основной язык"] },
  size: { icon: "database", shape: "flower", label: ["Repository size", "Размер"] },
  updated: { icon: "schedule", shape: "cookie", label: ["Last push", "Последний пуш"] },
  custom: { icon: "star", shape: "cookie", label: ["Label", "Подпись"] },
};

export const tileLabel = (kind: TileKind, lang: Lang) => TILE_META[kind].label[lang === "ru" ? 1 : 0];

export const tile = (kind: TileKind, lang: Lang, extra: Partial<Tile> = {}): Tile => ({ kind, label: tileLabel(kind, lang), ...extra });

export function fmt(n: number) {
  if (n >= 1e6) return `${(n / 1e6).toFixed(1).replace(/\.0$/, "")}M`;
  if (n >= 1e4) return `${(n / 1e3).toFixed(n >= 1e5 ? 0 : 1).replace(/\.0$/, "")}k`;
  return String(n);
}

export function bytes(kb: number) {
  if (kb >= 1024 * 10) return `${Math.round(kb / 1024)} MB`;
  if (kb >= 1024) return `${(kb / 1024).toFixed(1)} MB`;
  return `${kb} KB`;
}

export const tileValue = (t: Tile, d: Data) => figure(t, d) + (t.unit?.trim() ? ` ${t.unit.trim()}` : "");

function figure(t: Tile, d: Data): string {
  const r = d.repo;
  switch (t.kind) {
    case "stars": return fmt(d.stars);
    case "contributions": return fmt(d.contributions);
    case "repos": return fmt(d.repos);
    case "followers": return fmt(d.followers);
    case "streak": return String(d.streak.current);
    case "longest": return String(d.streak.longest);
    case "forks": return fmt(r?.forks ?? 0);
    case "issues": return fmt(r?.issues ?? 0);
    case "release": return r?.release?.tag ?? "–";
    case "watchers": return fmt(r?.watchers ?? 0);
    case "license": return r?.license || "–";
    case "language": return r?.language || d.languages[0]?.[0] || "–";
    case "size": return r?.size ? bytes(r.size) : "–";
    case "updated": return r?.updated ? r.updated.slice(0, 10) : "–";
    case "custom": return t.value ?? "";
  }
}

// The page on GitHub a repository's figure comes from.
const TILE_PAGES: Partial<Record<TileKind, string>> = { stars: "/stargazers", forks: "/forks", issues: "/issues", release: "/releases", watchers: "/watchers", updated: "/commits" };

export function tileUrl(t: Tile, c: Config, d: Data): string | undefined {
  if (t.url?.trim()) return t.url.trim();
  const page = TILE_PAGES[t.kind];
  if (c.mode === "repo") return page ? (d.repo?.url || `https://github.com/${c.login}/${c.repoName}`) + page : undefined;
  const org = c.kind === "org";
  const own = `https://github.com/${c.login}`;
  const all = org ? `https://github.com/orgs/${c.login}` : own;
  switch (t.kind) {
    case "stars": return org ? `${all}/repositories?q=sort:stars` : `${own}?tab=repositories&sort=stargazers`;
    case "repos": return org ? `${all}/repositories` : `${own}?tab=repositories`;
    case "followers": return org ? `${all}/followers` : `${own}?tab=followers`;
    case "contributions": case "streak": case "longest": return own;
  }
}

export const tileIcon = (t: Tile) => t.icon || TILE_META[t.kind].icon;
