import type { Ctx } from "./blocks";
import type { Box, Drawn } from "./frame";
import { badgesSection, commandsSection, ctaSection, infoSection, languagesSection, licenseSection, linksSection, listSection, parseTable, progressSection, shortcutsSection, tableSection, textSection, tilesSection, TREE_ICONS, treeSection } from "./sections";
import { gallerySection } from "./gallery";
import { activitySection } from "./activity";
import { customRepo, projectList, projectsSection, projectView } from "./projects";
import { tile, tileIcon } from "./tiles";
import type { ActivityData, BadgesData, CardType, CommandsData, Config, ContributingData, CtaData, Data, Divider, GalleryData, Lang, LicenseData, LinksData, ListData, Mode, ProgressData, ProjectsData, RepoCard, ShortcutsData, TableData, TextCardData, TilesData, TreeData } from "./types";

// One entry per card type: everything the renderer, the README writer and the app need to know about it.
// Adding a type means adding a section, an entry here and a form in the app.

export interface CardDef<D = any> {
  icon: string; // heading icon, also the type's icon in the app
  title: [string, string]; // default heading, English and Russian
  layouts?: string[]; // the first one is the default
  only?: Mode; // makes sense in one kind of README only
  fresh: (lang: Lang) => D; // the smallest complete data, used to fill gaps in saved cards
  section?: (ctx: Ctx, data: D, box: Box) => Drawn; // absent: the type draws its own picture (header, rows of buttons, dividers)
  filled: (data: D, d: Data) => boolean; // false leaves the card out of the README
  icons: (data: D, d: Data) => string[];
}

const def = <D>(x: CardDef<D>): CardDef => x as CardDef;

export const CARDS: Record<CardType, CardDef> = {
  hero: def<Config["hero"]>({
    icon: "account_circle", title: ["", ""],
    fresh: () => ({}) as Config["hero"],
    filled: () => true,
    icons: (h) => [...(h.chips ?? []).map((x) => x.icon), h.avatarIcon || "person"],
  }),
  buttons: def<Config["buttons"]>({
    icon: "widgets", title: ["", ""],
    fresh: () => ({ items: [] }),
    filled: (b) => b.items.length > 0,
    icons: (b) => b.items.map((x) => x.icon),
  }),
  socials: def<Config["socials"]>({
    icon: "share", title: ["", ""],
    fresh: () => ({ items: [], variant: "chip", fill: "tonal", card: true }),
    filled: (s) => s.items.length > 0,
    icons: (s) => s.items.map((x) => x.icon),
  }),
  divider: def<Divider>({
    icon: "animation", title: ["", ""],
    fresh: () => ({ id: "wave", shape: "wave", align: "center", text: "", icon: "" }),
    filled: () => true,
    icons: (dv) => [dv.icon],
  }),
  badges: def<BadgesData>({
    icon: "verified", title: ["Facts", "Факты"],
    fresh: () => ({ items: [] }),
    section: badgesSection,
    filled: (b) => b.items.some((x) => x.label.trim() || x.value.trim()),
    icons: (b) => b.items.map((x) => x.icon),
  }),
  tiles: def<TilesData>({
    icon: "monitoring", title: ["At a glance", "Коротко"], layouts: ["tiles", "big", "strip"],
    fresh: (lang) => ({
      tiles: (["stars", "forks", "issues", "release"] as const).map((k) => tile(k, lang)),
      noRelease: lang === "ru" ? "Релизов нет" : "No releases",
      passing: lang === "ru" ? "Сборка проходит" : "Build passing",
      failing: lang === "ru" ? "Сборка падает" : "Build failing",
      running: lang === "ru" ? "Сборка идёт" : "Build running",
      showBuild: true, showDate: true, showTopics: true,
    }),
    section: tilesSection,
    filled: () => true,
    icons: (s) => s.tiles.map(tileIcon),
  }),
  list: def<ListData>({
    icon: "bolt", title: ["Features", "Возможности"], layouts: ["rows", "columns", "cards", "steps", "checks", "chips"],
    fresh: () => ({ groups: [] }),
    section: listSection,
    filled: (l) => l.groups.some((g) => g.items.some((x) => x.label.trim())),
    icons: (l) => l.groups.flatMap((g) => g.items.map((x) => x.icon)),
  }),
  contributing: def<ContributingData>({
    icon: "group", title: ["Get involved", "Участие"], layouts: ["cards", "rows"],
    fresh: () => ({ cards: [] }),
    section: infoSection,
    filled: (s) => s.cards.some((x) => x.title.trim() || x.text.trim()),
    icons: (s) => s.cards.map((x) => x.icon),
  }),
  text: def<TextCardData>({
    icon: "notes", title: ["Note", "Примечание"], layouts: ["note", "lead", "quote"],
    fresh: () => ({ markdown: "" }),
    section: textSection,
    filled: (s) => !!s.markdown.trim(),
    icons: () => ["info", "lightbulb", "priority_high", "warning", "error"],
  }),
  table: def<TableData>({
    icon: "table_chart", title: ["Comparison", "Сравнение"],
    fresh: () => ({ rows: "" }),
    section: tableSection,
    filled: (s) => parseTable(s.rows).length > 0,
    icons: () => [],
  }),
  progress: def<ProgressData>({
    icon: "trending_up", title: ["Progress", "Прогресс"],
    fresh: () => ({ items: [] }),
    section: progressSection,
    filled: (s) => s.items.some((x) => x.label.trim()),
    icons: () => [],
  }),
  gallery: def<GalleryData>({
    icon: "photo_library", title: ["Screenshots", "Скриншоты"], layouts: ["carousel", "fade", "deck", "flow", "film", "reveal", "window", "grid", "wide", "phones"],
    fresh: () => ({ caption: "", layout: "carousel", items: [] }),
    section: gallerySection,
    filled: (g) => g.items.some((x) => x.image || x.path),
    icons: () => [],
  }),
  commands: def<CommandsData>({
    icon: "terminal", title: ["Commands", "Команды"], layouts: ["panels", "terminal", "steps"],
    fresh: () => ({ caption: "", groups: [] }),
    section: commandsSection,
    filled: (s) => s.groups.some((g) => g.lines.some((l) => l.trim())),
    icons: () => [],
  }),
  tree: def<TreeData>({
    icon: "account_tree", title: ["Architecture", "Архитектура"], only: "repo",
    fresh: () => ({ tree: "", source: "manual" }),
    section: treeSection,
    filled: (s) => !!s.tree.trim(),
    icons: () => TREE_ICONS,
  }),
  shortcuts: def<ShortcutsData>({
    icon: "keyboard", title: ["Keyboard shortcuts", "Горячие клавиши"], layouts: ["auto", "rows"],
    fresh: () => ({ items: [] }),
    section: shortcutsSection,
    filled: (s) => s.items.some((x) => x.keys.trim()),
    icons: () => [],
  }),
  languages: def({
    icon: "code", title: ["Languages", "Языки"], layouts: ["bar", "tiles", "rows", "columns", "donut", "rings", "bubbles", "dots", "chips"],
    fresh: () => ({}),
    section: languagesSection,
    filled: (_, d) => d.languages.length > 0,
    icons: () => [],
  }),
  projects: def<ProjectsData>({
    icon: "folder", title: ["Projects", "Проекты"], layouts: ["cards", "feature", "rows", "chips"], only: "profile",
    fresh: (lang) => ({ source: "pinned", count: 6, repos: [], custom: [], overrides: {}, empty: lang === "ru" ? "Описания пока нет." : "No description yet.", fork: "Fork" }),
    section: projectsSection,
    filled: (s, d) => (s.source === "manual" ? s.repos.some((n) => d.all.some((r) => r.name === n) || customRepo(s, n, d)) : projectList(s, d).length > 0),
    icons: (s, d) => projectList(s, d).map((r, n) => projectView(s, r, n).icon),
  }),
  activity: def<ActivityData>({
    icon: "calendar_month", title: ["Contributions", "Вклады"], layouts: ["heatmap", "bars", "months", "calendar"], only: "profile",
    fresh: (lang) => ({ weeks: 52, days: 30, months: 12, values: true, cell: "round", legend: true, weekdays: lang === "ru" ? "ВПВСЧПС" : "SMTWTFS" }),
    section: activitySection,
    filled: () => true,
    icons: () => [],
  }),
  cta: def<CtaData>({
    icon: "rocket_launch", title: ["Get in touch", "Связаться"], layouts: ["stack", "banner"],
    fresh: () => ({ body: "", icon: "rocket_launch", buttons: [], align: "left" }),
    section: ctaSection,
    filled: (s) => !!s.body.trim() || s.buttons.some((x) => x.label.trim()),
    icons: (s) => [s.icon],
  }),
  links: def<LinksData>({
    icon: "link", title: ["Links", "Ссылки"], layouts: ["rows", "grid", "chips"],
    fresh: () => ({ items: [] }),
    section: linksSection,
    filled: (s) => s.items.some((x) => x.label.trim()),
    icons: (s) => s.items.map((x) => x.icon),
  }),
  license: def<LicenseData>({
    icon: "gavel", title: ["License", "Лицензия"],
    fresh: () => ({ name: "", text: "" }),
    section: licenseSection,
    filled: (s) => !!(s.name.trim() || s.text.trim()),
    icons: () => [],
  }),
};

export const CARD_TYPES = Object.keys(CARDS) as CardType[];
// Types that can sit inside another card.
export const SECTION_TYPES = CARD_TYPES.filter((t) => CARDS[t].section);
export const fitsMode = (type: CardType, mode?: Mode) => !CARDS[type].only || CARDS[type].only === (mode === "repo" ? "repo" : "profile");

// Icons the sections draw on their own, whatever the card says.
export const SECTION_ICONS = ["check_circle", "cancel", "sync", "schedule", "check", "close", "arrow_outward", "gavel", "folder", "folder_open", "description", "link", "star", "content_copy"];

type Payload = RepoCard["data"];

// The card's own content followed by its further sections.
export const sectionsOf = (card: RepoCard): { type: CardType; title: string; data: Payload }[] => [
  { type: card.type, title: "", data: card.data },
  ...(card.parts ?? []).map((x) => ({ type: x.type, title: x.title ?? "", data: x.data })),
];

// Rewrites the data of every section of one type, in all cards and at any depth. Untouched cards keep their identity.
export function mapSections<D>(c: Config, type: CardType, fn: (data: D) => D): Config {
  let hit = false;
  const one = <T extends { type: CardType; data: Payload }>(x: T): T => {
    if (x.type !== type) return x;
    const next = fn(x.data as D);
    if ((next as unknown) === x.data) return x;
    hit = true;
    return { ...x, data: next as Payload };
  };
  const cards = (c.cards ?? []).map((card) => {
    const own = one(card);
    if (!card.parts?.length) return own;
    const parts = card.parts.map(one);
    return parts.some((x, n) => x !== card.parts![n]) ? { ...own, parts } : own;
  });
  return hit ? { ...c, cards } : c;
}

export const allSections = (c: Config, type: CardType) => (c.cards ?? []).flatMap((card) => sectionsOf(card).filter((x) => x.type === type));

export const cardFilled = (card: RepoCard, d: Data) => sectionsOf(card).some((x) => CARDS[x.type].filled(x.data, d));

const isHalf = (card: RepoCard) => !!CARDS[card.type].section && card.look?.width === "half";

// Visible cards in rows. Two half cards in a row share one; everything else stands alone.
// A card with nothing in it is not in the README, so it never takes a neighbour's place.
export function cardRows(c: Config, d: Data): RepoCard[][] {
  const rows: RepoCard[][] = [];
  let open: RepoCard[] | null = null;
  for (const card of c.cards ?? []) {
    if (card.hidden) continue;
    const pairs = isHalf(card) && cardFilled(card, d);
    if (pairs && open) {
      open.push(card);
      open = null;
      continue;
    }
    const row = [card];
    rows.push(row);
    if (cardFilled(card, d)) open = pairs ? row : null;
  }
  return rows;
}

// The type's gaps filled in, so a card saved by an older version or trimmed by hand still draws.
export function completeData(type: CardType, data: unknown, lang: Lang): Payload {
  const base = CARDS[type].fresh(lang) as Record<string, unknown>;
  const own = (data && typeof data === "object" ? data : {}) as Record<string, unknown>;
  const out: Record<string, unknown> = { ...base, ...own };
  for (const [k, v] of Object.entries(base)) {
    if (Array.isArray(v) ? !Array.isArray(out[k]) : typeof v === "string" && typeof out[k] !== "string") out[k] = v;
  }
  return out as unknown as Payload;
}
