import { about, AUTO_ICONS, buttons, card, contrib, credit, divider, hero, heatmap, overview, projectList, projectView, SITE_URL, socials, stack, stats, streak } from "./blocks";
import { FEATURE_ICON_NAMES } from "./repo";
import { tile, tileIcon, TILE_META } from "./tiles";
import { TREE_ICONS, architecture, build, contributing, features, install, languages, license, repostats, screenshots, shortcuts, usage } from "./repoblocks";
import { esc } from "./kit";
import { palette } from "./palette";
import type { BlockId, Config, Data, Divider, Icons, InfoCard, Shot, Lang, Mode, Tile, TileKind } from "./types";

export * from "./types";
export { palette } from "./palette";
export * from "./profile";
export * from "./repo";
export * from "./tiles";
export { TEXT_ICON } from "./kit";
export { REPO_URL, SITE_URL } from "./blocks";

export const BLOCKS: BlockId[] = ["hero", "socials", "about", "stack", "projects", "stats", "overview", "contrib", "heatmap", "streak", "divider-wave", "buttons"];
// Repository mode keeps the same editor and the same shared blocks, with its own cards.
export const REPO_BLOCKS: BlockId[] = ["hero", "buttons", "repostats", "features", "screenshots", "install", "build", "usage", "shortcuts", "architecture", "languages", "contributing", "license", "divider-wave", "socials"];
export const blocksFor = (mode?: Mode) => (mode === "repo" ? REPO_BLOCKS : BLOCKS);

// Blocks added after the first release: shown in new setups, hidden in saved profiles that predate them.
export const OPTIONAL_BLOCKS: BlockId[] = ["overview", "contrib", "heatmap"];

// Defaults
// The wave under the header is an ordinary divider, so it is edited like any other.
export const WAVE: Divider = { id: "wave", shape: "wave", align: "center", text: "", icon: "" };

export function defaults(login: string, lang: Lang): Config {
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

// A repository setup starts from the demo project; loading a real repository replaces its text.
export function repoDefaults(owner: string, name: string, lang: Lang): Config {
  const ru = lang === "ru";
  const base = defaults(owner, lang);
  return {
    ...base,
    mode: "repo",
    repoName: name,
    order: [...REPO_BLOCKS],
    hidden: ["socials"],
    hero: {
      ...base.hero,
      greeting: `${owner} /`,
      name: "",
      subtitle: ru ? "Уютный редактор пиксель-арта, который работает в браузере." : "A cozy pixel art editor that runs in the browser.",
      avatarSource: "icon" as const,
      avatarIcon: "palette",
      chips: [
        { icon: "brand:typescript", label: "TypeScript" },
        { icon: "gavel", label: "MIT" },
        { icon: "sell", label: "v1.4.0" },
      ],
    },
    buttons: {
      items: [
        { icon: "download", label: ru ? "Релизы" : "Releases", url: `https://github.com/${owner}/${name}/releases`, style: "filled" },
        { icon: "bug_report", label: ru ? "Задачи" : "Issues", url: `https://github.com/${owner}/${name}/issues`, style: "tonal" },
      ],
    },
    features: {
      ...base.features,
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
    install: { ...base.install, lines: [`git clone https://github.com/${owner}/${name}.git`, `cd ${name}`, "npm install"] },
    build: { ...base.build, lines: ["npm run build"] },
    usage: { ...base.usage, caption: ru ? "Запустите сервер разработки и откройте адрес из вывода." : "Start the dev server and open the address it prints.", lines: ["npm run dev", "# http://localhost:5173"] },
    shortcuts: {
      ...base.shortcuts,
      items: [
        { keys: "Ctrl+Z", label: ru ? "Отменить" : "Undo" },
        { keys: "Ctrl+S", label: ru ? "Сохранить" : "Save" },
        { keys: "B", label: ru ? "Кисть" : "Brush" },
        { keys: "E", label: ru ? "Ластик" : "Eraser" },
      ],
    },
    architecture: {
      ...base.architecture,
      tree: ["src/", "  editor/   # " + (ru ? "Холст, инструменты и история" : "Canvas, tools and history"), "  palette/  # " + (ru ? "Цветовые схемы" : "Color schemes"), "  main.ts", "public/      # " + (ru ? "Статические файлы" : "Static assets"), "package.json"].join("\n"),
    },
    contributing: {
      ...base.contributing,
      cards: [
        { icon: "handshake", title: ru ? "Помочь проекту" : "Contribute", text: ru ? "Сделайте форк, создайте ветку и откройте pull request. Небольшие точечные правки проверять проще всего." : "Fork the project, create a branch and open a pull request. Small, focused changes are the easiest to review." },
        { icon: "translate", title: ru ? "Переводы" : "Translate", text: ru ? "Строки лежат в src/i18n. Добавьте файл для своего языка и отправьте pull request." : "Strings live in src/i18n. Add a file for your language and send a pull request." },
      ],
    },
    screenshots: { ...base.screenshots, items: demoShots(ru) },
    license: { ...base.license, name: "MIT", text: ru ? "Можно свободно использовать, копировать и изменять. Полный текст в файле LICENSE." : "Free to use, copy and modify. The full text is in the LICENSE file." },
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
  const repo = c.mode === "repo";
  const base = repo ? repoDefaults(c.login, c.repoName ?? "", lang) : defaults(c.login, lang);
  const legacy = c.about as Config["about"] | undefined;
  const about = { title: legacy?.title ?? base.about.title, groups: legacy?.groups ?? (legacy?.items ? [{ title: "", items: legacy.items }] : base.about.groups) };

  // The wave used to be its own block; it is now a divider that can be edited or removed.
  const oldOrder = (c.order ?? []) as string[];
  const hadWave = oldOrder.includes("wave");
  let dividers = c.dividers ?? [];
  if (hadWave && !dividers.some((x) => x.id === "wave")) dividers = [...dividers, { ...WAVE }];
  const swap = (b: string) => (b === "wave" ? "divider-wave" : b) as BlockId;
  const dividerIds = dividers.map((x) => `divider-${x.id}` as BlockId);
  const all = blocksFor(c.mode).filter((b) => !b.startsWith("divider-") || dividerIds.includes(b) || (!c.order && b === "divider-wave"));
  const order = oldOrder.map(swap).filter((b) => all.includes(b) || dividerIds.includes(b));
  all.forEach((b, i) => {
    if (order.includes(b)) return;
    const prev = all.slice(0, i).reverse().find((x) => order.includes(x));
    order.splice(prev ? order.indexOf(prev) + 1 : 0, 0, b);
  });
  for (const b of dividerIds) if (!order.includes(b)) order.push(b);
  const hidden = [...(c.hidden ?? base.hidden)].map(swap);
  const saved = new Set(oldOrder);
  if (!repo) for (const b of OPTIONAL_BLOCKS) if (!saved.has(b) && !hidden.includes(b)) hidden.push(b);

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
export function slug(name: string) {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "x";
}

export function buttonUrl(c: Config, url: string) {
  return url || (c.mode === "repo" ? `https://github.com/${c.login}/${c.repoName}` : `https://github.com/${c.login}`);
}

// Generated files live in assets/ for a profile and in .readme/ for a repository, to keep the project root clean.
export const assetDir = (c: Config) => (c.mode === "repo" ? ".readme/assets" : "assets");
export const outputPath = (c: Config, path: string) => (c.mode === "repo" ? path.replace(/^assets\//, ".readme/assets/") : path);

export function usedIcons(c: Config, d: Data) {
  const names = new Set<string>(["favorite", "code", "monitoring", "star", "commit", "book_2", "group", "arrow_outward", "person", ...AUTO_ICONS]);
  for (const x of c.hero.chips) names.add(x.icon);
  for (const g of c.about.groups) for (const x of g.items) names.add(x.icon);
  for (const g of c.stack.groups) for (const x of g.items) names.add(x.icon);
  for (const x of c.buttons.items) names.add(x.icon);
  for (const x of c.socials.items) names.add(x.icon);
  names.add("local_fire_department");
  for (const m of Object.values(TILE_META)) names.add(m.icon);
  if (c.mode === "repo") {
    for (const n of [...TREE_ICONS, "image", "photo_library", "play_arrow", "fork_right", "bug_report", "sell", "check_circle", "cancel", "sync", "schedule", "bolt", "download", "build", "play_arrow", "keyboard", "account_tree", "folder", "description", "handshake", "translate", "gavel", ...FEATURE_ICON_NAMES]) names.add(n);
    for (const g of c.features.groups) for (const x of g.items) names.add(x.icon);
  }
  for (const x of c.dividers) if (x.icon) names.add(x.icon);
  names.add("trophy");
  names.add(c.hero.avatarIcon || "person");
  for (const t of [...c.stats.tiles, ...c.streak.tiles, ...c.overview.tiles, ...c.repostats.tiles]) names.add(tileIcon(t));
  for (const x of c.contributing.cards) names.add(x.icon);
  for (const o of Object.values(c.projects.overrides)) if (o.icon) names.add(o.icon);
  projectList(c, d).forEach((r, n) => names.add(projectView(c, r, n).icon));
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

// Opt-in blocks render only while they are in the layout.
function shown(c: Config, id: BlockId) {
  return c.order.includes(id) && !c.hidden.includes(id);
}

export function render(c: Config, d: Data, all: Icons, avatar: string | null, themes: ("light" | "dark")[] = ["light", "dark"]) {
  const icons = c.iconFill === false ? all : withFill(all);
  const files: Record<string, string> = {};
  const repos = projectList(c, d);
  for (const theme of themes) {
    const p = palette(c.seed, c.scheme, theme === "dark");
    const ctx = { c, d, p, i: icons };
    const put = (name: string, svg: string) => (files[`assets/${name}-${theme}.svg`] = svg);
    put("hero", hero(ctx, avatar));
    if (c.mode === "repo") {
      put("repostats", repostats(ctx));
      put("features", features(ctx));
      put("screenshots", screenshots(ctx));
      put("install", install(ctx));
      put("build", build(ctx));
      put("usage", usage(ctx));
      put("shortcuts", shortcuts(ctx));
      put("architecture", architecture(ctx));
      put("languages", languages(ctx));
      put("contributing", contributing(ctx));
      put("license", license(ctx));
        for (const [name, svg] of Object.entries(socials(ctx))) put(name, svg);
      for (const [name, svg] of Object.entries(buttons(ctx))) put(name, svg);
      put("credit", credit(ctx));
      for (const dv of c.dividers) if (shown(c, `divider-${dv.id}`)) put(`divider-${dv.id}`, divider(ctx, dv));
      continue;
    }
    put("about", about(ctx));
    put("stack", stack(ctx));
    put("stats", stats(ctx));
    put("streak", streak(ctx));
    for (const [name, svg] of Object.entries(socials(ctx))) put(name, svg);
    for (const [name, svg] of Object.entries(buttons(ctx))) put(name, svg);
    put("credit", credit(ctx));
    if (shown(c, "overview")) put("overview", overview(ctx));
    if (shown(c, "contrib")) put("contrib", contrib(ctx));
    if (shown(c, "heatmap")) put("heatmap", heatmap(ctx));
    for (const dv of c.dividers) if (shown(c, `divider-${dv.id}`)) put(`divider-${dv.id}`, divider(ctx, dv));
    repos.forEach((r, n) => put(`project-${slug(r.name)}`, card(ctx, r, n)));
  }
  return files;
}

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

type Pic = (name: string, alt: string, width?: string) => string;

const picIn = (dir: string): Pic => (name, alt, width = "100%") =>
  `<picture><source media="(prefers-color-scheme: dark)" srcset="${dir}/${name}-dark.svg">` +
  `<img src="${dir}/${name}-light.svg" width="${width}" alt="${esc(alt)}"></picture>`;

// The text to copy: without the "$" prompts people paste in.
export const commands = (lines: string[]) => lines.filter((l) => l.trim()).map((l) => l.replace(/^\s*\$\s+/, "")).join("\n");

function codeBlock(code: string, title: string) {
  const label = /[\u0400-\u04ff]/.test(title) ? "Скопировать" : "Copy";
  // The fence is longer than any run of backticks inside it.
  const fence = "`".repeat(Math.max(3, ...[...code.matchAll(/`+/g)].map((m) => m[0].length + 1)));
  return `<details><summary>${label}</summary>\n<div align="left">\n\n${fence}bash\n${code}\n${fence}\n\n</div>\n</details>`;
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

// A card with nothing in it is left out of a repository README.
function hasContent(c: Config, id: BlockId) {
  if (id === "install" || id === "build" || id === "usage") return c[id].lines.some((l) => l.trim());
  if (id === "shortcuts") return c.shortcuts.items.some((x) => x.keys.trim());
  if (id === "architecture") return !!c.architecture.tree.trim();
  if (id === "features") return c.features.groups.some((g) => g.items.length);
  if (id === "screenshots") return c.screenshots.items.length > 0;
  if (id === "contributing") return c.contributing.cards.some((x) => x.title.trim() || x.text.trim());
  if (id === "license") return !!(c.license.name.trim() || c.license.text.trim());
  return true;
}

export function readme(c: Config, d: Data, files: Record<string, string>) {
  const repos = c.mode === "repo" ? [] : projectList(c, d);
  const pic = picIn(assetDir(c));
  const parts: string[] = [];
  for (const id of c.order) {
    if (c.hidden.includes(id)) continue;
    if (c.mode === "repo" && (!hasContent(c, id) || (id === "languages" && !d.languages.length))) continue;
    if (id === "hero") parts.push(pic("hero", `${c.hero.greeting} ${c.hero.name || (c.mode === "repo" ? c.repoName : c.login)}`));
    if (c.mode === "repo" && ["repostats", "features", "screenshots", "install", "build", "usage", "shortcuts", "architecture", "languages", "contributing", "license"].includes(id)) {
      parts.push(pic(id, c[id as "install"].title));
    }
    // Text in a picture cannot be copied, so the commands are also folded away under the card.
    if (c.mode === "repo" && (id === "install" || id === "build" || id === "usage")) parts.push(codeBlock(commands(c[id].lines), c[id].title));
    if (id === "about") parts.push(pic("about", c.about.title));
    if (id === "stack") parts.push(pic("stack", c.stack.title));
    if (id === "stats") parts.push(pic("stats", c.stats.title));
    if (id === "overview") parts.push(pic("overview", c.overview.title));
    if (id === "contrib") parts.push(pic("contrib", c.contrib.title));
    if (id === "heatmap") parts.push(pic("heatmap", c.heatmap.title));
    if (id.startsWith("divider-")) parts.push(pic(id, c.dividers.find((x) => `divider-${x.id}` === id)?.text || "divider"));
    if (id === "streak") parts.push(pic("streak", c.streak.title));
    if (id === "socials" && c.socials.items.length) {
      const links = c.socials.items.map((s) => ({ url: s.url, alt: s.icon.replace("brand:", "") }));
      parts.push(linkRow(files, "social", links, c.socials.variant === "chip" ? "auto" : "56", "&nbsp;", pic));
    }
    if (id === "projects") {
      const cards = repos.map((r) => `<a href="${esc(r.url)}">${pic(`project-${slug(r.name)}`, r.name, "49%")}</a>`);
      for (let n = 0; n < cards.length; n += 2) parts.push(cards.slice(n, n + 2).join("&nbsp;"));
    }
    if (id === "buttons" && c.buttons.items.length) {
      const links = c.buttons.items.map((b) => ({ url: buttonUrl(c, b.url), alt: b.label }));
      parts.push(linkRow(files, "button", links, "auto", "&nbsp;&nbsp;", pic));
    }
  }
  const from = c.mode === "repo" && c.repoName ? `${c.login}/${c.repoName}` : c.login;
  parts.push(`<a href="${SITE_URL}?from=${encodeURIComponent(from)}">${pic("credit", "Made with Expressive Readme", "auto")}</a>`);
  return '<div align="center">\n\n' + parts.join("\n\n") + "\n\n</div>\n";
}
