import { type Ctx, AUTO_ICONS, buttons, buttonUrl, credit, divider, hero, SITE_URL, socials } from "./blocks";
import { FEATURE_ICON_NAMES } from "./repo";
import { tile, TILE_META } from "./tiles";
import { allSections, CARDS, CARD_TYPES, cardFilled, cardRows, completeData, mapSections, SECTION_ICONS, sectionsOf } from "./cards";
import { codeText } from "./sections";
import { cutTiles, onlyPieces, shiftPieces, VIEW, viewUrl, type Hot, type Tile as Slice, type Zone } from "./cut";
import { frame, HALF, withLabel, type FrameInput, type Framed } from "./frame";
import { esc, svg } from "./kit";
import { palette } from "./palette";
import { cardAlt, looksRussian, readmeText } from "./plain";
import { resolveConfig, varsOf } from "./vars";
import type { ActivityData, BlockId, CardPart, CardType, CommandsData, Config, CtaData, Data, Divider, GalleryData, ProjectsData, Icons, InfoCard, RepoCard, Shot, Lang, TilesData, TreeData, Tile, TileKind } from "./types";

export * from "./types";
export { palette } from "./palette";
export * from "./profile";
export * from "./repo";
export * from "./tiles";
export * from "./vars";
export * from "./cards";
export { cardAlt, cardPlain, plainLine, readmeText } from "./plain";
export * from "./decor";
export * from "./todo";
export { galleryStep, MOVING } from "./gallery";
import { githubKey } from "./projects";
export { addedRepo, githubKey, projectList, projectView, PROJECTS_MOST, repoFrom } from "./projects";
export type { Hot } from "./cut";
export { TEXT_ICON } from "./kit";
export { buttonUrl, REPO_URL, SITE_URL } from "./blocks";
export { VIEW } from "./cut";

// The fixed blocks a profile was made of before it became a list of cards.
const BLOCKS: BlockId[] = ["hero", "socials", "about", "stack", "projects", "stats", "overview", "contrib", "heatmap", "streak", "divider-wave", "buttons"];

// Blocks added after the first release: hidden in saved profiles that predate them.
const OPTIONAL_BLOCKS: BlockId[] = ["overview", "contrib", "heatmap"];

export const defaultTitle = (type: CardType, lang: Lang) => CARDS[type].title[lang === "ru" ? 1 : 0];

let cardSeq = 0;
export const newCardId = () => `c${Date.now().toString(36)}${(cardSeq++).toString(36)}${Math.random().toString(36).slice(2, 6)}`;

// The asset name each card renders to. The first card of a type keeps the plain name, the next
// ones get a number, so a single-card README reads exactly like the old block-based one.
export function cardNames(c: Config): Map<string, string> {
  const out = new Map<string, string>();
  const perType = new Map<CardType, number>();
  for (const card of c.cards ?? []) {
    if (card.type === "hero") {
      out.set(card.id, "hero");
      continue;
    }
    if (card.type === "divider") {
      out.set(card.id, `divider-${(card.data as Divider).id}`);
      continue;
    }
    const n = (perType.get(card.type) ?? 0) + 1;
    perType.set(card.type, n);
    out.set(card.id, n === 1 ? card.type : `${card.type}-${n}`);
  }
  return out;
}

// Socials and buttons are rows of small pictures. The first row keeps the short names, later rows carry their number.
export const rowPrefix = (name: string) => (name === "socials" ? "social" : name === "buttons" ? "button" : name.replace("-", ""));

// Defaults
// The wave under the header is an ordinary divider, so it is edited like any other.
export const WAVE: Divider = { id: "wave", shape: "wave", align: "center", text: "", icon: "" };

function fields(login: string, lang: Lang): Config {
  const ru = lang === "ru";
  return {
    version: 1,
    login,
    seed: "#FF5CA8",
    seedFromAvatar: true,
    scheme: "tonalSpot",
    motion: true,
    iconFill: true,
    order: [...BLOCKS],
    hidden: [],
    hero: {
      greeting: ru ? "Привет, я" : "Hi, I'm",
      name: "",
      subtitle: ru ? "Делаю интерфейсы и небольшие полезные утилиты." : "I build interfaces and small useful tools.",
      typing: true,
      avatarShape: "cookie12",
      avatarMotion: "halo",
      avatarSource: "github",
      avatarIcon: "person",
      chips: [
        { icon: "location_on", label: ru ? "Земля" : "Earth" },
        { icon: "code", label: "TypeScript · Python" },
      ],
    },
    about: {
      title: ru ? "Обо мне" : "About me",
      groups: [
        {
          title: "",
          items: [
            { icon: "person", label: ru ? "Разработчик и дизайнер" : "Developer and designer" },
            { icon: "code", label: ru ? "В основном фронтенд" : "Mostly frontend" },
            { icon: "palette", label: ru ? "Люблю Material Design" : "Into Material Design" },
            { icon: "handshake", label: ru ? "Открыт к совместным проектам" : "Open to working together" },
          ],
        },
      ],
    },
    stack: {
      title: ru ? "Стек" : "Tech stack",
      groups: [
        { title: "Main", items: [{ icon: "brand:typescript", label: "TypeScript" }, { icon: "brand:react", label: "React" }, { icon: "brand:python", label: "Python" }] },
        { title: "Tools", items: [{ icon: "brand:git", label: "Git" }, { icon: "brand:figma", label: "Figma" }, { icon: "brand:github", label: "GitHub" }] },
      ],
    },
    projects: {
      source: "pinned",
      repos: [],
      custom: [],
      overrides: {},
      empty: ru ? "Описания пока нет." : "No description yet.",
      fork: "Fork",
    },
    stats: {
      title: ru ? "Активность на GitHub" : "GitHub activity",
      tiles: (["stars", "contributions", "repos", "followers"] as const).map((k) => tile(k, lang)),
      showCalendar: true,
      calendar: ru ? "Последние 21 день" : "Last 21 days",
      weekdays: ru ? "ВПВСЧПС" : "SMTWTFS",
      languages: ru ? "Языки в моих проектах" : "Languages across my projects",
      showLanguages: true,
    },
    streak: {
      title: ru ? "Серия" : "Streak",
      tiles: (["streak", "longest"] as const).map((k) => tile(k, lang)),
      days: ru ? "дн." : "days",
    },
    socials: {
      items: [
        { icon: "brand:telegram", url: "https://t.me/" },
        { icon: "brand:discord", url: "https://discord.com/" },
        { icon: "brand:x", url: "https://x.com/" },
      ],
      variant: "chip",
      fill: "tonal",
      card: true,
    },
    overview: {
      title: ru ? "Обзор активности" : "Activity overview",
      caption: ru ? "Последние 30 дней" : "Last 30 days",
      tiles: (["contributions", "streak", "longest"] as const).map((k) => tile(k, lang)),
      showStrip: true,
      days: 30,
    },
    contrib: { title: ru ? "Вклад по месяцам" : "Contribution activity", caption: ru ? "Последние 12 месяцев" : "Last 12 months", months: 12, values: true },
    heatmap: { title: ru ? "Карта вкладов" : "Contributions heatmap", caption: ru ? "Последние 52 недели" : "Last 52 weeks", weeks: 52, cell: "square", legend: true },
    dividers: [{ ...WAVE }],
    repostats: {
      title: ru ? "Коротко" : "At a glance",
      tiles: (["stars", "forks", "issues", "release"] as const).map((k) => tile(k, lang)),
      noRelease: ru ? "Релизов нет" : "No releases",
      passing: ru ? "Сборка проходит" : "Build passing",
      failing: ru ? "Сборка падает" : "Build failing",
      running: ru ? "Сборка идёт" : "Build running",
      showBuild: true,
      showDate: true,
      showTopics: true,
    },
    features: { title: ru ? "Возможности" : "Features", groups: [{ title: "", items: [] }] },
    install: { title: ru ? "Установка" : "Installation", caption: "", lines: [] },
    build: { title: ru ? "Сборка из исходников" : "Building from source", caption: "", lines: [] },
    usage: { title: ru ? "Использование" : "Usage", caption: "", lines: [] },
    shortcuts: { title: ru ? "Горячие клавиши" : "Keyboard shortcuts", items: [] },
    architecture: { title: ru ? "Архитектура" : "Architecture", tree: "" },
    languages: { title: ru ? "Языки" : "Languages" },
    contributing: {
      title: ru ? "Участие" : "Get involved",
      cards: [
        { icon: "handshake", title: ru ? "Помочь проекту" : "Contribute", text: "" },
        { icon: "translate", title: ru ? "Переводы" : "Translate", text: "" },
      ],
    },
    license: { title: ru ? "Лицензия" : "License", name: "", text: "" },
    screenshots: { title: ru ? "Скриншоты" : "Screenshots", caption: "", layout: "carousel", items: [] },
    buttons: {
      items: [
        { icon: "language", label: ru ? "Мой сайт" : "My website", url: "https://example.com", style: "filled" },
        { icon: "book_2", label: ru ? "Все репозитории" : "All repositories", url: "", style: "tonal" },
      ],
    },
  };
}

// A new profile. The card ids are the names profileParts looks for when an existing README is read.
export function defaults(login: string, lang: Lang): Config {
  const ru = lang === "ru";
  const base = fields(login, lang);
  const activity = (over: Partial<ActivityData>) => ({ ...(CARDS.activity.fresh(lang) as ActivityData), ...over });
  const cards: RepoCard[] = [
    { id: "hero", type: "hero", data: base.hero },
    { id: "socials", type: "socials", data: base.socials },
    { id: "about", type: "list", title: base.about.title, look: { icon: "person" }, data: { layout: "columns", groups: base.about.groups } },
    { id: "stack", type: "list", title: base.stack.title, look: { icon: "code" }, data: { layout: "chips", groups: base.stack.groups } },
    { id: "projects", type: "projects", title: defaultTitle("projects", lang), data: CARDS.projects.fresh(lang) },
    {
      id: "stats", type: "tiles", title: base.stats.title,
      data: { ...profileTiles(lang), tiles: base.stats.tiles },
      parts: [{ id: "stats-languages", type: "languages", title: base.stats.languages, data: { layout: "bar" } }],
    },
    {
      id: "activity", type: "activity", title: defaultTitle("activity", lang), note: ru ? "Последний год, сейчас серия {{streak}} дн." : "The last year, on a streak of {{streak}} days right now", data: activity({ layout: "heatmap" }),
      parts: [{ id: "activity-days", type: "activity", title: base.overview.caption, data: activity({ layout: "bars", days: 30 }) }],
    },
    { id: "divider-wave", type: "divider", data: { ...WAVE } },
    { id: "buttons", type: "buttons", data: base.buttons },
  ];
  return { ...base, order: [], hidden: [], cards };
}

// Tiles on a profile have no build, release or topics to show.
const profileTiles = (lang: Lang): TilesData => ({ ...(CARDS.tiles.fresh(lang) as TilesData), showBuild: false, showDate: false, showTopics: false });

// A repository setup starts from the demo project; loading a real repository replaces its text.
// Repository mode is a list of card instances (v2): several per type, the hero alone.
export function repoDefaults(owner: string, name: string, lang: Lang): Config {
  const ru = lang === "ru";
  const base = fields(owner, lang);
  const cards: RepoCard[] = [
    {
      id: "hero",
      type: "hero",
      data: {
        ...base.hero,
        greeting: "{{owner}} /",
        name: "",
        subtitle: ru ? "Уютный редактор пиксель-арта, который работает в браузере." : "A cozy pixel art editor that runs in the browser.",
        avatarSource: "icon",
        avatarIcon: "palette",
        chips: [
          { icon: "brand:typescript", label: "{{language}}" },
          { icon: "gavel", label: "{{license}}" },
          { icon: "sell", label: "{{latest_tag|unreleased}}" },
        ],
      },
    },
    {
      id: "buttons",
      type: "buttons",
      data: {
        items: [
          { icon: "download", label: ru ? "Релизы" : "Releases", url: "{{release_url}}", style: "filled" },
          { icon: "bug_report", label: ru ? "Задачи" : "Issues", url: "{{repo_url}}/issues", style: "tonal" },
        ],
      },
    },
    {
      id: "tiles",
      type: "tiles",
      title: defaultTitle("tiles", lang),
      data: {
        tiles: (["stars", "forks", "issues", "release"] as const).map((k) => tile(k, lang)),
        noRelease: ru ? "Релизов нет" : "No releases",
        passing: ru ? "Сборка проходит" : "Build passing",
        failing: ru ? "Сборка падает" : "Build failing",
        running: ru ? "Сборка идёт" : "Build running",
        showBuild: true,
        showDate: true,
        showTopics: true,
      },
    },
    {
      id: "list",
      type: "list",
      title: defaultTitle("list", lang),
      data: {
        groups: [
          {
            title: "",
            items: [
              { icon: "palette", label: ru ? "Палитры подстраиваются под тему системы" : "Palettes follow your system theme" },
              { icon: "public", label: ru ? "Работает офлайн, прямо в браузере" : "Works offline, right in the browser" },
              { icon: "bolt", label: ru ? "Быстрая кисть без задержек на больших холстах" : "A fast brush with no lag on large canvases" },
              { icon: "translate", label: ru ? "Интерфейс на нескольких языках" : "Interface in several languages" },
            ],
          },
        ],
      },
    },
    { id: "gallery", type: "gallery", title: defaultTitle("gallery", lang), data: { caption: "", layout: "carousel", items: demoShots(ru) } },
    {
      id: "commands",
      type: "commands",
      title: defaultTitle("commands", lang),
      data: {
        caption: "",
        groups: [
          { label: ru ? "Установка" : "Installation", language: "bash", lines: ["git clone {{repo_url}}.git", "cd {{repo}}", "npm install"] },
          { label: ru ? "Сборка из исходников" : "Building from source", language: "bash", lines: ["npm run build"] },
          { label: ru ? "Использование" : "Usage", language: "bash", caption: ru ? "Запустите сервер разработки и откройте адрес из вывода." : "Start the dev server and open the address it prints.", lines: ["npm run dev", "# http://localhost:5173"] },
        ],
      },
    },
    {
      id: "tree",
      type: "tree",
      title: defaultTitle("tree", lang),
      data: {
        tree: ["src/", "  editor/   # " + (ru ? "Холст, инструменты и история" : "Canvas, tools and history"), "  palette/  # " + (ru ? "Цветовые схемы" : "Color schemes"), "  main.ts", "public/      # " + (ru ? "Статические файлы" : "Static assets"), "package.json"].join("\n"),
        source: "manual",
      },
    },
    {
      id: "shortcuts",
      type: "shortcuts",
      title: defaultTitle("shortcuts", lang),
      data: {
        items: [
          { keys: "Ctrl+Z", label: ru ? "Отменить" : "Undo" },
          { keys: "Ctrl+S", label: ru ? "Сохранить" : "Save" },
          { keys: "B", label: ru ? "Кисть" : "Brush" },
          { keys: "E", label: ru ? "Ластик" : "Eraser" },
        ],
      },
    },
    { id: "languages", type: "languages", title: defaultTitle("languages", lang), data: {} },
    {
      id: "contributing",
      type: "contributing",
      title: defaultTitle("contributing", lang),
      data: {
        cards: [
          { icon: "handshake", title: ru ? "Помочь проекту" : "Contribute", text: ru ? "Сделайте форк, создайте ветку и откройте pull request. Небольшие точечные правки проверять проще всего." : "Fork the project, create a branch and open a pull request. Small, focused changes are the easiest to review." },
          { icon: "translate", title: ru ? "Переводы" : "Translate", text: ru ? "Строки лежат в src/i18n. Добавьте файл для своего языка и отправьте pull request." : "Strings live in src/i18n. Add a file for your language and send a pull request." },
        ],
      },
    },
    { id: "license", type: "license", title: defaultTitle("license", lang), data: { name: "{{license}}", text: ru ? "Можно свободно использовать, копировать и изменять. Полный текст в файле LICENSE." : "Free to use, copy and modify. The full text is in the LICENSE file." } },
    { id: "socials", type: "socials", hidden: true, data: { ...base.socials } },
  ];
  return {
    ...base,
    mode: "repo",
    repoName: name,
    order: [],
    hidden: [],
    cards,
  };
}

// Adds defaults for fields a saved profile.json from an older version does not have.
// Setups saved before tiles kept their labels in separate fields; carry those labels over.
function tilesOf(saved: unknown, fallback: Tile[], old: Record<string, unknown>, names: Partial<Record<TileKind, string>>): Tile[] {
  if (Array.isArray(saved)) return saved as Tile[];
  return fallback.map((t) => {
    const key = names[t.kind];
    const label = key && typeof old[key] === "string" ? (old[key] as string) : t.label;
    return { ...t, label };
  });
}

function treeOf(items: { name: string; text: string }[]) {
  return items.map((x) => (x.name && x.text ? `${x.name}  # ${x.text}` : x.name || `# ${x.text}`)).join("\n");
}

export function withDefaults(c: Config, lang: Lang = "en"): Config {
  if (c.mode === "repo") return withRepoDefaults(c, lang);
  if (Array.isArray(c.cards) && c.cards.length) {
    const base = defaults(c.login, lang);
    return { ...base, ...c, order: [], hidden: [], cards: completeCards(c.cards, base, lang) };
  }
  return migrateProfile(fixedBlocks(c, lang), lang);
}

// A profile from before cards, with everything its version lacked filled in.
function fixedBlocks(c: Config, lang: Lang): Config {
  const base = fields(c.login, lang);
  const legacy = c.about as Config["about"] | undefined;
  const about = { title: legacy?.title ?? base.about.title, groups: legacy?.groups ?? (legacy?.items ? [{ title: "", items: legacy.items }] : base.about.groups) };

  // The wave used to be its own block; it is now a divider that can be edited or removed.
  const oldOrder = (c.order ?? []) as string[];
  const hadWave = oldOrder.includes("wave");
  let dividers = c.dividers ?? [];
  if (hadWave && !dividers.some((x) => x.id === "wave")) dividers = [...dividers, { ...WAVE }];
  const swap = (b: string) => (b === "wave" ? "divider-wave" : b) as BlockId;
  const dividerIds = dividers.map((x) => `divider-${x.id}` as BlockId);
  const all = BLOCKS.filter((b) => !b.startsWith("divider-") || dividerIds.includes(b) || (!c.order && b === "divider-wave"));
  const order = oldOrder.map(swap).filter((b) => all.includes(b) || dividerIds.includes(b));
  all.forEach((b, i) => {
    if (order.includes(b)) return;
    const prev = all.slice(0, i).reverse().find((x) => order.includes(x));
    order.splice(prev ? order.indexOf(prev) + 1 : 0, 0, b);
  });
  for (const b of dividerIds) if (!order.includes(b)) order.push(b);
  const hidden = [...(c.hidden ?? base.hidden)].map(swap);
  const saved = new Set(oldOrder);
  for (const b of OPTIONAL_BLOCKS) if (!saved.has(b) && !hidden.includes(b)) hidden.push(b);

  const st = (c.stats ?? {}) as unknown as Record<string, unknown>;
  const sk = (c.streak ?? {}) as unknown as Record<string, unknown>;
  const rs = (c.repostats ?? {}) as unknown as Record<string, unknown>;
  const ar = (c.architecture ?? {}) as Config["architecture"];
  const co = (c.contributing ?? {}) as Config["contributing"];
  const cards: InfoCard[] = co.cards ?? [
    { icon: "handshake", title: co.contributeTitle ?? base.contributing.cards[0].title, text: co.text ?? "" },
    { icon: "translate", title: co.translateTitle ?? base.contributing.cards[1].title, text: co.translate ?? "" },
  ].filter((x) => x.text.trim());

  return {
    ...base,
    ...c,
    order,
    hidden,
    hero: { ...base.hero, ...c.hero },
    about,
    stack: { ...base.stack, ...c.stack },
    projects: { ...base.projects, ...c.projects },
    stats: { ...base.stats, ...c.stats, tiles: tilesOf(st.tiles, base.stats.tiles, st, { stars: "stars", contributions: "contributions", repos: "repos", followers: "followers" }) },
    streak: { ...base.streak, ...c.streak, tiles: tilesOf(sk.tiles, base.streak.tiles, sk, { streak: "current", longest: "longest" }) },
    socials: { ...base.socials, ...c.socials },
    buttons: { ...base.buttons, ...c.buttons },
    overview: { ...base.overview, ...c.overview },
    contrib: { ...base.contrib, ...c.contrib },
    dividers,
    heatmap: { ...base.heatmap, ...c.heatmap },
    repostats: { ...base.repostats, ...c.repostats, tiles: tilesOf(rs.tiles, base.repostats.tiles, rs, { stars: "stars", forks: "forks", issues: "issues", release: "release" }) },
    features: { ...base.features, ...c.features },
    install: { ...base.install, ...c.install },
    build: { ...base.build, ...c.build },
    usage: { ...base.usage, ...c.usage },
    shortcuts: { ...base.shortcuts, ...c.shortcuts },
    architecture: { title: ar.title ?? base.architecture.title, tree: ar.tree ?? (ar.items ? treeOf(ar.items) : base.architecture.tree) },
    languages: { ...base.languages, ...c.languages },
    contributing: { title: co.title ?? base.contributing.title, cards },
    license: { ...base.license, ...c.license },
    screenshots: { ...base.screenshots, ...c.screenshots },
  };
}

// Fixed blocks -> cards. The order, the hidden blocks and every saved word are kept.
function migrateProfile(c: Config, lang: Lang): Config {
  const hidden = new Set<string>(c.hidden);
  const activity = (over: Partial<ActivityData>) => ({ ...(CARDS.activity.fresh(lang) as ActivityData), weekdays: c.stats.weekdays, ...over });
  const tiles = (list: Tile[], over: Partial<TilesData> = {}): TilesData => ({ ...profileTiles(lang), tiles: list, ...over });
  const parts = (...list: (CardPart | false)[]) => {
    const kept = list.filter((x): x is CardPart => !!x);
    return kept.length ? { parts: kept } : {};
  };
  const make = (id: BlockId): RepoCard | null => {
    if (id.startsWith("divider-")) {
      const dv = c.dividers.find((x) => `divider-${x.id}` === id);
      return dv ? { id, type: "divider", data: dv } : null;
    }
    switch (id) {
      case "hero": return { id, type: "hero", data: c.hero };
      case "socials": return { id, type: "socials", data: c.socials };
      case "buttons": return { id, type: "buttons", data: c.buttons };
      case "about": return { id, type: "list", title: c.about.title, look: { icon: "favorite" }, data: { layout: "rows", groups: c.about.groups } };
      case "stack": return { id, type: "list", title: c.stack.title, look: { icon: "code" }, data: { layout: "chips", groups: c.stack.groups } };
      case "projects": return { id, type: "projects", title: "", look: { surface: "none", heading: "none" }, data: { ...c.projects, layout: "cards", count: 6, topics: true } };
      case "stats": return {
        id, type: "tiles", title: c.stats.title, data: tiles(c.stats.tiles),
        ...parts(
          c.stats.showCalendar && { id: "stats-calendar", type: "activity", title: c.stats.calendar, data: activity({ layout: "calendar" }) },
          c.stats.showLanguages && { id: "stats-languages", type: "languages", title: c.stats.languages, data: { layout: "bar" } },
        ),
      };
      case "streak": return { id, type: "tiles", title: c.streak.title, look: { icon: "local_fire_department" }, data: tiles(c.streak.tiles.map((t) => (t.kind === "streak" || t.kind === "longest" ? { ...t, unit: t.unit ?? c.streak.days } : t)), { layout: "big" }) };
      case "overview": return {
        id, type: "tiles", title: c.overview.title, note: c.overview.caption, data: tiles(c.overview.tiles),
        ...parts(c.overview.showStrip && { id: "overview-days", type: "activity", title: "", data: activity({ layout: "bars", days: c.overview.days }) }),
      };
      case "contrib": return { id, type: "activity", title: c.contrib.title, note: c.contrib.caption, data: activity({ layout: "months", months: c.contrib.months, values: c.contrib.values }) };
      case "heatmap": return { id, type: "activity", title: c.heatmap.title, note: c.heatmap.caption, data: activity({ layout: "heatmap", weeks: c.heatmap.weeks, cell: c.heatmap.cell, legend: c.heatmap.legend }) };
      default: return null;
    }
  };
  const cards = c.order.flatMap((id) => {
    const card = make(id);
    return card ? [hidden.has(id) ? { ...card, hidden: true } : card] : [];
  });
  return { ...c, order: [], hidden: [], cards };
}

// Repository mode. A saved setup arrives either as v2 (a list of cards) or as v1 (one fixed key
// per block, the order and hidden lists naming them). v1 opens through a lossless migration;
// v2 is topped up with whatever fields newer versions added.
const baseData = (base: Config, type: CardType) => base.cards?.find((k) => k.type === type)?.data;

function withRepoDefaults(c: Config, lang: Lang): Config {
  const base = repoDefaults(c.login, c.repoName ?? "", lang);
  const out: Config = { ...base, ...c, order: [], hidden: [] };
  const saved = Array.isArray(c.cards) ? (c.cards as RepoCard[]) : [];
  out.cards = saved.length ? completeCards(saved, base, lang) : migrateCards(c, base, lang);
  return out;
}

function completeCards(saved: RepoCard[], base: Config, lang: Lang): RepoCard[] {
  const seen = new Set<string>();
  const out: RepoCard[] = [];
  let heroDone = false;
  for (const raw of saved) {
    const card = raw as RepoCard;
    if (!card || !Object.hasOwn(CARDS, card.type)) continue;
    let id = typeof card.id === "string" && card.id ? card.id : newCardId();
    if (seen.has(id)) id = newCardId();
    seen.add(id);
    if (card.type === "hero") {
      if (heroDone) continue;
      heroDone = true;
      out.push({ ...card, id, title: undefined, data: { ...(baseData(base, "hero") as Config["hero"]), ...((card.data ?? {}) as Config["hero"]) } });
      continue;
    }
    const title = typeof card.title === "string" ? card.title : defaultTitle(card.type, lang);
    const parts = Array.isArray(card.parts)
      ? card.parts.filter((x) => x && CARDS[x.type]?.section).map((x) => ({ ...x, id: x.id || newCardId(), data: completeData(x.type, x.data, lang) }))
      : undefined;
    out.push({ ...card, id, title, hidden: !!card.hidden, data: completeData(card.type, card.data, lang), ...(parts?.length ? { parts } : { parts: undefined }) });
  }
  if (!heroDone) out.unshift({ id: "hero", type: "hero", data: baseData(base, "hero") as Config["hero"] });
  return out;
}

// v1 repository setup -> v2 cards. Every saved field lands on the matching card; the three code
// cards become one commands card with three groups, as the roadmap describes.
function migrateCards(c: Config, base: Config, lang: Lang): RepoCard[] {
  const hidden = new Set((c.hidden ?? []).map(String));
  const legacyOrder = ["hero", "buttons", "repostats", "features", "screenshots", "install", "build", "usage", "shortcuts", "architecture", "languages", "contributing", "license", "divider-wave", "socials"];
  const order = (c.order ?? []).length ? (c.order as string[]).filter((b) => b !== "wave") : legacyOrder;
  const cards: RepoCard[] = [];
  const hid = (legacy: string, card: RepoCard): RepoCard => (hidden.has(legacy) ? { ...card, hidden: true } : card);
  const cmdIds = ["install", "build", "usage"] as const;
  const isCmd = (b: string) => (cmdIds as readonly string[]).includes(b);
  const cmdList = order.filter(isCmd);
  const cmdGroups = (cmdList.length ? cmdList : cmdIds).map((id) => {
    const src = c[id as "install"];
    return { label: src?.title || defaultTitle("commands", lang), language: "bash", caption: src?.caption || undefined, lines: src?.lines ?? [] };
  });
  let cmdDone = false;
  const dividers = c.dividers ?? [];
  const hadWave = ((c.order ?? []) as string[]).includes("wave");
  if (hadWave && !dividers.some((x) => x.id === "wave")) dividers.push({ ...WAVE });

  for (const b of order) {
    if (b === "hero") {
      cards.push(hid(b, { id: "hero", type: "hero", data: { ...(base.hero as Config["hero"]), ...(c.hero ?? {}) } }));
      continue;
    }
    if (isCmd(b)) {
      if (cmdDone) continue;
      cmdDone = true;
      const allHidden = (cmdList.length ? cmdList : cmdIds).every((id) => hidden.has(id));
      cards.push({ id: "commands", type: "commands", title: defaultTitle("commands", lang), hidden: allHidden, data: { caption: "", groups: cmdGroups } });
      continue;
    }
    if (b.startsWith("divider-")) {
      const dv = dividers.find((x) => `divider-${x.id}` === b);
      if (dv) cards.push(hid(b, { id: b, type: "divider", data: dv }));
      continue;
    }
    switch (b) {
      case "socials":
        cards.push(hid(b, { id: "socials", type: "socials", data: { ...(base.socials as Config["socials"]), ...(c.socials ?? {}) } }));
        break;
      case "buttons":
        cards.push(hid(b, { id: "buttons", type: "buttons", data: { ...(base.buttons as Config["buttons"]), ...(c.buttons ?? {}) } }));
        break;
      case "repostats": {
        const s = c.repostats;
        const def = baseData(base, "tiles") as TilesData;
        cards.push(hid(b, {
          id: "tiles", type: "tiles", title: s?.title ?? defaultTitle("tiles", lang),
          data: { ...def, ...(s ?? {}), tiles: tilesOf(s?.tiles, def.tiles, (s ?? {}) as Record<string, unknown>, { stars: "stars", forks: "forks", issues: "issues", release: "release" }) },
        }));
        break;
      }
      case "features":
        cards.push(hid(b, { id: "list", type: "list", title: c.features?.title ?? defaultTitle("list", lang), data: { groups: c.features?.groups ?? [] } }));
        break;
      case "screenshots": {
        const s = c.screenshots;
        cards.push(hid(b, { id: "gallery", type: "gallery", title: s?.title ?? defaultTitle("gallery", lang), data: { caption: s?.caption ?? "", layout: s?.layout === "grid" ? "grid" : "carousel", items: s?.items ?? [] } }));
        break;
      }
      case "shortcuts":
        cards.push(hid(b, { id: "shortcuts", type: "shortcuts", title: c.shortcuts?.title ?? defaultTitle("shortcuts", lang), data: { items: c.shortcuts?.items ?? [] } }));
        break;
      case "architecture": {
        const a = c.architecture;
        cards.push(hid(b, { id: "tree", type: "tree", title: a?.title ?? defaultTitle("tree", lang), data: { tree: a?.tree ?? (a?.items ? treeOf(a.items) : ""), source: "manual" } }));
        break;
      }
      case "languages":
        cards.push(hid(b, { id: "languages", type: "languages", title: c.languages?.title ?? defaultTitle("languages", lang), data: {} }));
        break;
      case "contributing": {
        const co = c.contributing;
        const items: InfoCard[] = co?.cards ?? [
          { icon: "handshake", title: co?.contributeTitle ?? defaultTitle("contributing", lang), text: co?.text ?? "" },
          { icon: "translate", title: co?.translateTitle ?? "Translate", text: co?.translate ?? "" },
        ].filter((x) => x.text.trim());
        cards.push(hid(b, { id: "contributing", type: "contributing", title: co?.title ?? defaultTitle("contributing", lang), data: { cards: items } }));
        break;
      }
      case "license": {
        const s = c.license;
        cards.push(hid(b, { id: "license", type: "license", title: s?.title ?? defaultTitle("license", lang), data: { name: s?.name ?? "", text: s?.text ?? "" } }));
        break;
      }
    }
  }
  for (const dv of dividers) {
    const id = `divider-${dv.id}`;
    if (!cards.some((k) => k.id === id)) cards.push(hid(id, { id, type: "divider", data: dv }));
  }
  if (!cards.some((k) => k.type === "hero")) cards.unshift({ id: "hero", type: "hero", data: { ...(base.hero as Config["hero"]), ...(c.hero ?? {}) } });
  return cards;
}

// Streak
export function streakOf(counts: number[], todayIncluded = true) {
  let longest = 0;
  let run = 0;
  for (const c of counts) {
    run = c > 0 ? run + 1 : 0;
    longest = Math.max(longest, run);
  }
  let current = 0;
  let i = counts.length - 1;
  if (todayIncluded && i >= 0 && counts[i] === 0) i--;
  for (; i >= 0 && counts[i] > 0; i--) current++;
  return { current, longest };
}

// Files
// Generated files live in assets/ for a profile and in .readme/ for a repository, to keep the project root clean.
export const assetDir = (c: Config) => (c.mode === "repo" ? ".readme/assets" : "assets");
export const outputPath = (c: Config, path: string) => (c.mode === "repo" ? path.replace(/^assets\//, ".readme/assets/") : path);

export function usedIcons(c: Config, d: Data) {
  const names = new Set<string>(["favorite", "code", "monitoring", "star", "commit", "book_2", "group", "arrow_outward", "person", ...AUTO_ICONS]);
  names.add("local_fire_department");
  for (const m of Object.values(TILE_META)) names.add(m.icon);
  names.add("trophy");
  for (const n of [...SECTION_ICONS, ...FEATURE_ICON_NAMES]) names.add(n);
  for (const card of c.cards ?? []) {
    names.add(card.look?.icon ?? CARDS[card.type].icon);
    for (const x of sectionsOf(card)) for (const n of CARDS[x.type].icons(x.data, d)) names.add(n);
  }
  return [...names].filter(Boolean);
}

export function pickIcons(all: Icons, names: string[]): Icons {
  const out: Icons = { symbol: {}, brand: {} };
  for (const n of names) {
    if (n.startsWith("brand:")) {
      const b = all.brand[n.slice(6)];
      if (b) out.brand[n.slice(6)] = { t: b.t, d: b.d, c: b.c };
    } else {
      if (all.symbol[n]) out.symbol[n] = all.symbol[n];
      if (all.symbol[n + "#fill"]) out.symbol[n + "#fill"] = all.symbol[n + "#fill"];
    }
  }
  return out;
}

const filled = new WeakMap<Icons, Icons>();

export function withFill(icons: Icons): Icons {
  let hit = filled.get(icons);
  if (hit && Object.keys(hit.symbol).length === Object.keys(icons.symbol).length) return hit;
  const symbol = { ...icons.symbol };
  for (const [k, v] of Object.entries(icons.symbol)) if (k.endsWith("#fill")) symbol[k.slice(0, -5)] = v;
  hit = { brand: icons.brand, symbol };
  filled.set(icons, hit);
  return hit;
}

// What the frame needs to know about a card: its heading and the sections under it.
function framed(card: RepoCard): FrameInput {
  const own = card.type === "cta" ? (card.data as CtaData) : null;
  const look = { ...(own?.align === "center" ? { align: "center" as const } : {}), ...card.look };
  // A banner is one low line, so it brings its own heading.
  const slim = own?.layout === "banner" && look.width !== "half" && !card.note?.trim() && !!(card.title?.trim() || own.body.trim());
  return {
    slim,
    title: card.title ?? "",
    note: card.note ?? "",
    icon: look.icon || own?.icon || CARDS[card.type].icon,
    look,
    sections: sectionsOf(card).map((x) => withLabel(x.title, (ctx, box) => CARDS[x.type].section!(ctx, x.data, box))),
  };
}

// One row of the README as it is cut into linked pictures: a whole card, or two halves side by side.
interface CutRow {
  name: string;
  tiles: Slice[];
  paint: (tile: Slice) => string;
}

const APART = 840 - HALF; // where the right one of two halves starts

const cardUrl = (card: RepoCard) => card.look?.url?.trim() || undefined;

// Lays out the pictures of a row, or returns null when it has no links and stays as it is.
function cutRow(c: Config, row: { name: string; title: string; alt: string; url?: string; art: Framed }[]): CutRow | null {
  if (!row.some((x) => x.art.hot.length)) return null;
  const tall = Math.max(...row.map((x) => x.art.height));
  const width = row.length > 1 ? 840 : row[0].art.width;
  const hots: Hot[] = row.flatMap((x, n) => x.art.hot.map((k) => ({ ...k, x: k.x + n * APART })));
  const zones: Zone[] = row.map((x, n) => ({ x: n * APART, w: row.length > 1 ? (n ? HALF : APART) : width, url: x.url, alt: x.title }));
  // A card that leads nowhere but to its own viewer page stays in one piece, so that page shows all of it.
  const alone = hots.length === 1 && row.length === 1 && !row[0].url && hots[0].url.startsWith(VIEW);
  const tiles = alone ? [{ x: 0, y: 0, w: width, h: tall, url: hots[0].url, alt: row[0].title || hots[0].alt }] : cutTiles(width, tall, hots, zones);
  // The first plain tile of each card speaks for it; the others are silent to a screen reader.
  // A linked tile keeps its own name in front of the card's words.
  row.forEach((card, n) => {
    const zx = n * APART;
    const zw = row.length > 1 ? (n ? HALF : APART) : width;
    const own = tiles.filter((t) => Math.min(t.x + t.w, zx + zw) - Math.max(t.x, zx) > 0);
    const first = own.find((t) => !t.alt) ?? own[0];
    const words = card.alt.trim() || card.title;
    if (!first || !words) return;
    first.alt = first.alt && first.alt !== card.title ? `${first.alt}. ${words}` : words;
  });
  // A press on a gallery opens the page that leafs through it, reading the slice the pictures ended up in.
  for (const t of tiles) {
    if (!t.url?.startsWith(VIEW)) continue;
    const uid = t.url.slice(VIEW.length);
    const box = hots.find((x) => x.pic === uid);
    const at = box ? tiles.findIndex((x) => box.x + box.w / 2 >= x.x && box.x + box.w / 2 < x.x + x.w && box.y + box.h / 2 >= x.y && box.y + box.h / 2 < x.y + x.h) : -1;
    t.url = at < 0 ? undefined : viewUrl(SITE_URL, `${rawDir(c)}/${sliceName(row[0].name, at)}-light.svg`, uid);
  }
  let whole = "";
  let css = "";
  const body = () => {
    if (!whole) {
      whole = row.map((x, n) => (n ? `<g transform="translate(${APART} 0)">${shiftPieces(x.art.body(tall), APART, 0)}</g>` : x.art.body(tall))).join("");
      css = row.map((x) => x.art.css).join("");
    }
    return whole;
  };
  return { name: row[0].name, tiles, paint: (t) => svg(t.w, t.h, onlyPieces(body(), t), t.alt ?? "", c.motion, css, t) };
}

// The GitHub repositories the project cards know by address only, as "owner/name".
export const linkedKeys = (c: Config): string[] => [
  ...new Set((c.cards ?? []).flatMap(sectionsOf).filter((x) => x.type === "projects").flatMap((x) => (x.data as ProjectsData).custom ?? []).map((r) => githubKey(r.url)).filter((k): k is string => !!k)),
];

// The repository a profile README lives in.
export const PROFILE_README = (c: Config) => (c.kind === "org" ? ".github" : c.login);

// Where the pictures of the README end up, as the address of a raw file names it.
const rawDir = (c: Config) =>
  c.mode === "repo" ? `${c.login}/${c.repoName}/HEAD/.readme/assets` : c.kind === "org" ? `${c.login}/.github/HEAD/profile/assets` : `${c.login}/${c.login}/HEAD/assets`;

const sliceName = (name: string, n: number) => `${name}-p${n + 1}`;

// The cards of a row, laid out.
const framedRow = (ctx: Ctx, row: RepoCard[], names: Map<string, string>) =>
  row.map((card) => ({ name: names.get(card.id)!, title: card.title || card.type, alt: cardAlt(ctx.c, ctx.d, card), url: cardUrl(card), art: frame(ctx, framed(card), names.get(card.id)!) }));

// The clickable areas of every card, for the app to lay over its preview.
export function hotsOf(rawC: Config, d: Data): Map<string, { w: number; h: number; hot: Hot[] }> {
  const c = resolveConfig(rawC, varsOf(rawC, d));
  const out = new Map<string, { w: number; h: number; hot: Hot[] }>();
  const ctx = plainCtx(c, d);
  const names = cardNames(c);
  for (const row of cardRows(c, d)) {
    if (!CARDS[row[0].type].section) continue;
    const cards = framedRow(ctx, row, names);
    const tall = Math.max(...cards.map((x) => x.art.height));
    cards.forEach((x, n) => out.set(row[n].id, { w: x.art.width, h: tall, hot: x.art.hot }));
  }
  return out;
}

// Galleries turned to another picture, by the name their clickable areas carry. For looking only, never saved.
export type Steps = Record<string, { start: number; phase: number }>;

export function withSteps(c: Config, steps: Steps): Config {
  if (!Object.keys(steps).length) return c;
  const names = cardNames(c);
  const cards = (c.cards ?? []).map((card) => {
    const at = (n: number) => steps[`${names.get(card.id)}-${n}`];
    const own = card.type === "gallery" && at(0) ? { ...card, data: { ...(card.data as GalleryData), ...at(0) } } : card;
    if (!card.parts?.some((x, n) => x.type === "gallery" && at(n + 1))) return own;
    return { ...own, parts: card.parts.map((x, n) => (x.type === "gallery" && at(n + 1) ? { ...x, data: { ...(x.data as GalleryData), ...at(n + 1) } } : x)) };
  });
  return { ...c, cards };
}

// Sizes do not depend on the palette or the icons, so a layout alone can do without both.
const plainCtx = (c: Config, d: Data): Ctx => ({ c, d, p: palette(c.seed, c.scheme, false), i: { symbol: {}, brand: {} } });

// cut: cards with links come out as the linked pictures the README is made of, instead of as one picture.
export function render(rawC: Config, d: Data, all: Icons, avatar: string | null, themes: ("light" | "dark")[] = ["light", "dark"], cut = false) {
  // {{variables}} are resolved here, so the app preview, the CLI and CI all render the same words.
  const c = resolveConfig(rawC, varsOf(rawC, d));
  const icons = c.iconFill === false ? all : withFill(all);
  const files: Record<string, string> = {};
  for (const theme of themes) {
    const p = palette(c.seed, c.scheme, theme === "dark");
    const ctx = { c, d, p, i: icons };
    const put = (name: string, svg: string) => (files[`assets/${name}-${theme}.svg`] = svg);
    const names = cardNames(c);
    for (const row of cardRows(c, d)) {
      const [card] = row;
      const name = names.get(card.id)!;
      if (card.type === "hero") put(name, hero(ctx, card.data as Config["hero"], avatar));
      else if (card.type === "divider") put(name, divider(ctx, card.data as Divider));
      else if (!CARDS[card.type].section) {
        const pieces = card.type === "socials" ? socials(ctx, card.data as Config["socials"], rowPrefix(name)) : buttons(ctx, card.data as Config["buttons"], rowPrefix(name));
        for (const [piece, svg] of Object.entries(pieces)) put(piece, svg);
      } else {
        const cards = framedRow(ctx, row, names);
        const slices = cut ? cutRow(c, cards) : null;
        if (slices) {
          slices.tiles.forEach((t, n) => put(sliceName(slices.name, n), slices.paint(t)));
          continue;
        }
        // Cards that share a row are painted as tall as the taller one.
        const tall = Math.max(...cards.map((x) => x.art.height));
        for (const x of cards) put(x.name, x.art.paint(tall));
      }
    }
    put("credit", credit(ctx));
  }
  return files;
}

// A gallery shot can name a repository path instead of carrying an embedded picture. The app fetches
// and shrinks those in the browser, the CLI and CI read them from the checkout; this puts the fetched
// pictures onto the copy that is about to be rendered. The setup itself keeps the paths.
export function withShotImages(c: Config, images: Record<string, string>): Config {
  if (!Object.keys(images).length) return c;
  return mapSections<GalleryData>(c, "gallery", (g) => {
    const wanted = (s: Shot) => !s.image && !!s.path && !!images[s.path];
    return g.items.some(wanted) ? { ...g, items: g.items.map((s) => (wanted(s) ? { ...s, image: images[s.path!] } : s)) } : g;
  });
}

// Repository paths the galleries name but have no picture for yet.
export const shotPaths = (c: Config) => [...new Set(allSections(c, "gallery").flatMap((x) => (x.data as GalleryData).items.filter((s) => s.path && !s.image).map((s) => s.path!)))];

// Puts a freshly read tree into every tree that follows the repository.
export const withTree = (c: Config, tree: string) => mapSections<TreeData>(c, "tree", (x) => (x.source === "auto" && x.tree !== tree ? { ...x, tree } : x));
export const followsTree = (c: Config) => allSections(c, "tree").some((x) => (x.data as TreeData).source === "auto");

// Readme
function linkRow(files: Record<string, string>, prefix: string, links: { url: string; alt: string }[], loose: string, sep: string, pic: Pic) {
  const width = (name: string) => Number(/width="([\d.]+)"/.exec(files[`assets/${name}-light.svg`] ?? "")?.[1] ?? 0);
  if (files[`assets/${prefix}-l-light.svg`]) {
    const pct = (name: string) => `${(Math.floor((width(name) / 840) * 100000) / 1000).toFixed(3)}%`;
    return (
      pic(`${prefix}-l`, "", pct(`${prefix}-l`)) +
      links.map((l, n) => `<a href="${esc(l.url)}">${pic(`${prefix}-${n + 1}`, l.alt, pct(`${prefix}-${n + 1}`))}</a>`).join("") +
      pic(`${prefix}-r`, "", pct(`${prefix}-r`))
    );
  }
  return links.map((l, n) => `<a href="${esc(l.url)}">${pic(`${prefix}-${n + 1}`, l.alt, loose)}</a>`).join(sep);
}

type Pic = (name: string, alt: string, width?: string, align?: string) => string;

const picIn = (dir: string): Pic => (name, alt, width = "100%", align) =>
  `<picture><source media="(prefers-color-scheme: dark)" srcset="${dir}/${name}-dark.svg">` +
  `<img src="${dir}/${name}-light.svg" width="${width}"${align ? ` align="${align}"` : ""} alt="${esc(alt)}"></picture>`;

const linked = (url: string | undefined, img: string) => (url ? `<a href="${esc(url)}">${img}</a>` : img);

// The linked pictures of a row, edge to edge: nothing may stand between them.
const slicesOf = (cut: CutRow, pic: Pic) =>
  cut.tiles.map((t, n) => linked(t.url, pic(sliceName(cut.name, n), t.alt ?? "", `${(Math.floor((t.w / 840) * 100000) / 1000).toFixed(3)}%`, "top"))).join("");

// GitHub's own code block, which comes with a copy button of its own.
function codeBlock(code: string, language: string) {
  // The fence is longer than any run of backticks inside it.
  const fence = "`".repeat(Math.max(3, ...[...code.matchAll(/`+/g)].map((m) => m[0].length + 1)));
  return `<div align="left">\n\n${fence}${language.trim()}\n${code}\n${fence}\n\n</div>`;
}

// Placeholder pictures for the demo repository.
function demoShots(ru: boolean): Shot[] {
  const art = (bg: string, fg: string, shapes: string) =>
    `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 400" preserveAspectRatio="xMidYMid slice"><rect width="640" height="400" fill="${bg}"/><g fill="${fg}">${shapes}</g></svg>`)}`;
  const pixels = [[2, 1], [3, 1], [1, 2], [2, 2], [3, 2], [4, 2], [2, 3], [3, 3]].map(([x, y]) => `<rect x="${170 + x * 50}" y="${70 + y * 50}" width="46" height="46" rx="10"/>`).join("");
  return [
    { image: art("#ffd9e3", "#8c4a62", pixels), caption: ru ? "Холст" : "The canvas" },
    { image: art("#ffdcc1", "#7d5635", [0, 1, 2, 3, 4].map((n) => `<circle cx="${120 + n * 100}" cy="200" r="${34 + n * 4}" opacity="${0.4 + n * 0.15}"/>`).join("")), caption: ru ? "Палитры" : "Palettes" },
    { image: art("#e3bdc6", "#43292f", [0, 1, 2].map((n) => `<rect x="90" y="${80 + n * 90}" width="${460 - n * 90}" height="60" rx="30"/>`).join("")), caption: ru ? "История правок" : "History" },
  ];
}

// The commands a card asks to have written under it as code blocks.
export const codeUnder = (card: RepoCard): { language: string; text: string }[] =>
  sectionsOf(card)
    .filter((x) => x.type === "commands" && (x.data as CommandsData).copy === "block")
    .flatMap((x) => (x.data as CommandsData).groups)
    .filter((g) => g.lines.some((l) => l.trim()))
    .map((g) => ({ language: g.language, text: codeText(g) }));

// The language switcher at the top of a multilingual README. Native markdown, because links
// inside an SVG cannot be clicked on GitHub.
function switcher(c: Config): string | null {
  const i18n = c.i18n;
  if (!i18n || i18n.locales.length < 2) return null;
  const locFile = (loc: string) => (loc === i18n.default ? "README.md" : `README.${loc}.md`);
  const links = i18n.locales.map((loc) => `<a href="${esc(locFile(loc))}">${esc(loc.toUpperCase())}</a>`);
  if (i18n.switcher === "details") return `<details>\n<summary><b>Language</b></summary>\n\n${links.join(" &nbsp;·&nbsp; ")}\n\n</details>`;
  return links.join(" &nbsp;·&nbsp; ");
}

export function readme(rawC: Config, d: Data, files: Record<string, string>) {
  const c = resolveConfig(rawC, varsOf(rawC, d));
  const pic = picIn(assetDir(c));
  const parts: string[] = [];
  const flat = plainCtx(c, d);
  const top = switcher(c);
  if (top) parts.push(top);
  const names = cardNames(c);
  for (const row of cardRows(c, d)) {
    const cards = row.filter((card) => cardFilled(card, d));
    if (!cards.length) continue;
    const [card] = cards;
    const name = names.get(card.id)!;
    if (card.type === "hero") {
      const h = card.data as Config["hero"];
      parts.push(linked(h.url?.trim(), pic("hero", cardAlt(c, d, card) || `${h.greeting} ${h.name || c.repoName || c.login}`)));
    } else if (card.type === "divider") {
      parts.push(pic(name, cardAlt(c, d, card) || (card.data as Divider).text || "divider"));
    } else if (card.type === "socials") {
      const st = card.data as Config["socials"];
      parts.push(linkRow(files, rowPrefix(name), st.items.map((s) => ({ url: s.url, alt: s.icon.replace("brand:", "") })), st.variant === "chip" ? "auto" : "56", "&nbsp;", pic));
    } else if (card.type === "buttons") {
      const links = (card.data as Config["buttons"]).items.map((b) => ({ url: buttonUrl(c, b.url), alt: b.label }));
      parts.push(linkRow(files, rowPrefix(name), links, "auto", "&nbsp;&nbsp;", pic));
    } else {
      const cut = cutRow(c, framedRow(flat, cards, names));
      if (cut) parts.push(slicesOf(cut, pic));
      else parts.push(cards.map((k) => linked(cardUrl(k), pic(names.get(k.id)!, cardAlt(c, d, k) || k.title || k.type, k.look?.width === "half" ? "49%" : "100%", "top"))).join("&nbsp;"));
      for (const x of cards.flatMap(codeUnder)) parts.push(codeBlock(x.text, x.language));
    }
  }
  const from = c.mode === "repo" && c.repoName ? `${c.login}/${c.repoName}` : c.login;
  parts.push(`<a href="${SITE_URL}?from=${encodeURIComponent(from)}">${pic("credit", "Made with Expressive Readme", "auto")}</a>`);
  const words = (c.textReadme !== undefined ? c.textReadme : readmeText(c, d)).trim();
  if (words) {
    const title = looksRussian(c) ? "Текст README" : "Text README";
    parts.push(`<details>\n<summary>${title}</summary>\n\n<div align="left">\n\n${words}\n\n</div>\n</details>`);
  }
  return '<div align="center">\n\n' + parts.join("\n\n") + "\n\n</div>\n";
}
