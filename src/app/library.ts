import { CARDS, defaults, defaultTitle, fitsMode, newCardId, repoDefaults, type CardLook, type CardPart, type CardType, type Lang, type Mode, type RepoCard } from "../render";

// The card library: ready-made cards to start from. A preset is a type with its data, look and sections
// already filled in, mostly with tags, so it shows the repository's own values the moment it is added.
export type Shelf = "start" | "numbers" | "content" | "code" | "community";
export const SHELVES: Shelf[] = ["start", "numbers", "content", "code", "community"];

type Pair = [string, string];

export interface Preset {
  id: string;
  shelf: Shelf;
  type: CardType;
  only?: Mode; // belongs to one kind of README, mostly because of its tags
  name: Pair;
  icon?: string;
  title?: Pair;
  note?: Pair;
  look?: CardLook;
  data?: (w: (en: string, ru: string) => string) => object; // absent: the demo project's version of the type
  parts?: (w: (en: string, ru: string) => string) => Omit<CardPart, "id">[];
}

const facts = (w: (en: string, ru: string) => string) => ({
  items: [
    { icon: "sell", label: w("Version", "Версия"), value: "{{latest_tag|unreleased}}", tone: "primary" },
    { icon: "gavel", label: w("License", "Лицензия"), value: "{{license}}", tone: "tertiary" },
    { icon: "code", label: w("Built with", "Написано на"), value: "{{language}}", tone: "secondary" },
    { icon: "star", label: w("Stars", "Звёзды"), value: "{{stars}}", tone: "neutral" },
    { icon: "schedule", label: w("Updated", "Обновлено"), value: "{{updated}}", tone: "neutral" },
  ],
});

export const LIBRARY: Preset[] = [
  // Start
  { id: "release", only: "repo", shelf: "start", type: "cta", icon: "campaign", name: ["Latest release", "Последний релиз"], title: ["{{repo}} {{latest_tag|is on its way}}", "{{repo}} {{latest_tag|скоро выйдет}}"], look: { surface: "tint" },
    data: (w) => ({ icon: "campaign", layout: "banner", align: "left", body: w("Released on {{release_date}}. Free under {{license}}.", "Вышел {{release_date}}. Лицензия {{license}}."), buttons: [{ label: w("Download", "Скачать"), url: "{{release_url}}", style: "filled" }, { label: w("All releases", "Все релизы"), url: "{{repo_url}}/releases", style: "outlined" }] }) },
  { id: "badges", only: "repo", shelf: "start", type: "badges", name: ["Fact badges", "Бейджи с фактами"], look: { heading: "none", surface: "none", align: "center" }, data: (w) => ({ ...facts(w), align: "center" }) },
  { id: "intro", only: "repo", shelf: "start", type: "text", icon: "format_size", name: ["Big intro", "Крупное вступление"], title: ["What is {{repo}}?", "Что такое {{repo}}?"], look: { heading: "large" }, data: (w) => ({ layout: "lead", markdown: w("{{description|One or two sentences that tell a stranger what this does and why it is worth a look.}}", "{{description|Одно-два предложения о том, что это и зачем оно нужно.}}") }) },
  { id: "buttons", shelf: "start", type: "buttons", name: ["Buttons", "Кнопки"] },
  { id: "links", only: "repo", shelf: "start", type: "links", name: ["Links", "Ссылки"], data: (w) => ({ layout: "grid", items: [{ icon: "book_2", label: w("Documentation", "Документация"), url: "{{repo_url}}#readme" }, { icon: "sell", label: w("Changelog", "Список изменений"), url: "{{repo_url}}/releases" }, { icon: "bug_report", label: w("Report a bug", "Сообщить об ошибке"), url: "{{repo_url}}/issues/new" }, { icon: "group", label: w("Discussions", "Обсуждения"), url: "{{repo_url}}/discussions" }] }) },
  // Numbers
  { id: "tiles", shelf: "numbers", type: "tiles", name: ["Stat tiles", "Плитки с цифрами"] },
  { id: "big", shelf: "numbers", type: "tiles", icon: "pin", name: ["Big numbers", "Крупные цифры"], look: { heading: "none", surface: "tint" }, data: () => ({ layout: "big", showBuild: false, showDate: false, showTopics: false }) },
  { id: "strip", shelf: "numbers", type: "tiles", icon: "label", name: ["Stat strip", "Цифры в строку"], look: { heading: "none" }, data: () => ({ layout: "strip", showTopics: false }) },
  { id: "languages", shelf: "numbers", type: "languages", name: ["Languages", "Языки"], data: () => ({ layout: "tiles" }) },
  { id: "bubbles", shelf: "numbers", type: "languages", icon: "bubble_chart", name: ["Language bubbles", "Пузыри языков"], data: () => ({ layout: "bubbles" }) },
  { id: "langcolumns", shelf: "numbers", type: "languages", icon: "bar_chart", name: ["Language columns", "Столбцы языков"], data: () => ({ layout: "columns" }) },
  { id: "langdots", shelf: "numbers", type: "languages", icon: "grid_view", name: ["Language dots", "Точки языков"], data: () => ({ layout: "dots" }) },
  { id: "donut", shelf: "numbers", type: "languages", icon: "donut_large", name: ["Language ring", "Кольцо языков"], look: { width: "half" }, data: () => ({ layout: "donut" }) },
  { id: "progress", shelf: "numbers", type: "progress", name: ["Progress bars", "Полосы прогресса"], title: ["Road to 1.0", "Дорога к 1.0"], data: (w) => ({ items: [{ label: w("Core features", "Основные функции"), value: "80" }, { label: w("Documentation", "Документация"), value: "45" }, { label: w("Tests", "Тесты"), value: "30" }] }) },
  // Content
  { id: "features", shelf: "content", type: "list", icon: "grid_view", name: ["Feature cards", "Карточки функций"], data: (w) => ({ layout: "cards", groups: [{ title: "", items: [{ icon: "bolt", label: w("Fast", "Быстро"), text: w("Starts instantly and stays out of the way.", "Запускается мгновенно и не мешает.") }, { icon: "palette", label: w("Good looking", "Красиво"), text: w("Follows your theme, light or dark.", "Следует вашей теме, светлой или тёмной.") }, { icon: "lock", label: w("Private", "Приватно"), text: w("Nothing leaves your machine.", "Ничего не покидает ваш компьютер.") }] }] }) },
  { id: "list", shelf: "content", type: "list", name: ["Feature list", "Список функций"] },
  { id: "steps", only: "repo", shelf: "content", type: "list", icon: "format_list_numbered", name: ["Numbered steps", "Шаги по порядку"], title: ["How it works", "Как это работает"], data: (w) => ({ layout: "steps", groups: [{ title: "", items: [{ icon: "download", label: w("Install {{repo}}", "Установите {{repo}}"), text: w("Grab {{latest_tag|the latest build}} from the releases page.", "Возьмите {{latest_tag|последнюю сборку}} на странице релизов.") }, { icon: "tune", label: w("Set it up", "Настройте"), text: w("Pick a theme and a folder.", "Выберите тему и папку.") }, { icon: "check", label: w("Done", "Готово"), text: w("That is all there is to it.", "Больше ничего не нужно.") }] }] }) },
  { id: "checks", shelf: "content", type: "list", icon: "checklist", name: ["Roadmap", "Планы"], title: ["Roadmap", "Планы"], data: (w) => ({ layout: "checks", groups: [{ title: "", items: [{ icon: "check", label: w("First public release", "Первый публичный релиз"), done: true }, { icon: "check", label: w("Plugins", "Плагины") }, { icon: "check", label: w("Mobile version", "Мобильная версия") }] }] }) },
  { id: "todo", only: "repo", shelf: "content", type: "list", icon: "checklist", name: ["Roadmap from TODO.md", "Планы из TODO.md"], title: ["Roadmap", "Планы"], look: { icon: "checklist" }, data: () => ({ layout: "checks", source: "todo", files: "", groups: [] }) },
  { id: "stack", only: "repo", shelf: "content", type: "list", icon: "layers", name: ["Tech stack", "Стек"], title: ["Built with", "Сделано на"], look: { width: "half" }, data: () => ({ layout: "chips", groups: [{ title: "", items: [{ icon: "code", label: "{{language}}" }, { icon: "brand:react", label: "React" }, { icon: "brand:vite", label: "Vite" }, { icon: "brand:docker", label: "Docker" }] }] }) },
  { id: "table", only: "repo", shelf: "content", type: "table", name: ["Comparison table", "Таблица сравнения"], title: ["How it compares", "Сравнение"], data: (w) => ({ rows: [w("Feature | {{repo}} | Others", "Функция | {{repo}} | Другие"), w("Works offline | yes | no", "Работает офлайн | да | нет"), w("Open source | yes | sometimes", "Открытый код | да | иногда"), w("Price | Free | Paid", "Цена | Бесплатно | Платно")].join("\n") }) },
  { id: "text", only: "repo", shelf: "content", type: "text", name: ["Text", "Текст"], title: ["About", "О проекте"], data: (w) => ({ markdown: w("Write anything here. **Bold**, *italic*, `code` and lists all work, and {{repo}} fills itself in.\n\n- One point\n- Another point", "Пишите что угодно. Работают **жирный**, *курсив*, `код` и списки, а {{repo}} подставится сам.\n\n- Один пункт\n- Другой пункт") }) },
  { id: "callout", only: "repo", shelf: "content", type: "text", icon: "lightbulb", name: ["Callout", "Выноска"], look: { heading: "none", surface: "none" }, data: (w) => ({ markdown: w("> [!TIP]\n> {{repo}} {{latest_tag}} is the current version.", "> [!TIP]\n> Текущая версия {{repo}}: {{latest_tag}}.") }) },
  { id: "quote", shelf: "content", type: "text", icon: "format_quote", name: ["Quote", "Цитата"], look: { heading: "none", surface: "tint", accent: "tertiary" }, data: (w) => ({ layout: "quote", markdown: w("Somebody said something nice.\n\nName, where they said it", "Кто-то сказал хорошее.\n\nИмя, где это было") }) },
  { id: "gallery", shelf: "content", type: "gallery", name: ["Screenshots", "Скриншоты"] },
  { id: "deck", shelf: "content", type: "gallery", icon: "layers", name: ["Picture deck", "Стопка картинок"], data: () => ({ layout: "deck", captionAt: "under" }) },
  { id: "flow", shelf: "content", type: "gallery", icon: "view_column", name: ["Spotlight pictures", "Картинки в фокусе"], data: () => ({ layout: "flow", captionAt: "over" }) },
  { id: "film", shelf: "content", type: "gallery", icon: "splitscreen_right", name: ["Film strip", "Лента картинок"], data: () => ({ layout: "film", captionOff: true }) },
  { id: "window", shelf: "content", type: "gallery", icon: "desktop_windows", name: ["Browser window", "Окно браузера"], data: () => ({ layout: "window", captionAt: "under" }) },
  { id: "phones", shelf: "content", type: "gallery", icon: "mobile", name: ["Phone screens", "Экраны телефона"], data: () => ({ layout: "phones" }) },
  { id: "divider", shelf: "content", type: "divider", name: ["Divider", "Разделитель"] },
  // Code
  { id: "install", only: "repo", shelf: "code", type: "commands", name: ["Install", "Установка"], title: ["Get started", "Начало работы"], data: (w) => ({ layout: "terminal", caption: "", groups: [{ label: w("Get the code", "Получить код"), language: "bash", lines: ["git clone {{repo_url}}.git", "cd {{repo}}"] }, { label: w("Run it", "Запустить"), language: "bash", lines: ["npm install", "npm run dev"] }] }) },
  { id: "guide", only: "repo", shelf: "code", type: "commands", icon: "format_list_numbered", name: ["Setup guide", "Пошаговая установка"], title: ["Setup", "Установка"], data: (w) => ({ layout: "steps", caption: "", groups: [{ label: w("Clone", "Клонировать"), language: "bash", lines: ["git clone {{repo_url}}.git", "cd {{repo}}"] }, { label: w("Install", "Установить"), language: "bash", lines: ["npm install"] }, { label: w("Start", "Запустить"), language: "bash", lines: ["npm run dev"] }] }) },
  { id: "snippet", only: "repo", shelf: "code", type: "commands", icon: "code_blocks", name: ["Code example", "Пример кода"], title: ["Example", "Пример"], data: () => ({ caption: "", groups: [{ label: "", language: "ts", lines: ["import { create } from \"{{repo}}\";", "", "const app = create({ theme: \"dark\" });", "app.start();"] }] }) },
  { id: "tree", shelf: "code", type: "tree", name: ["File tree", "Дерево файлов"] },
  { id: "shortcuts", shelf: "code", type: "shortcuts", name: ["Shortcuts", "Горячие клавиши"] },
  // Community
  { id: "contributing", only: "repo", shelf: "community", type: "contributing", name: ["Get involved", "Участие"] },
  { id: "support", only: "repo", shelf: "community", type: "cta", icon: "favorite", name: ["Support", "Поддержка"], title: ["Like {{repo}}?", "Нравится {{repo}}?"], look: { surface: "solid", align: "center" }, data: (w) => ({ icon: "favorite", align: "center", body: w("{{stars}} people starred it already. One more would make the day.", "Уже {{stars}} звёзд. Ещё одна порадует."), buttons: [{ label: w("Star on GitHub", "Поставить звезду"), url: "{{repo_url}}", style: "filled" }] }) },
  { id: "socials", shelf: "community", type: "socials", name: ["Socials", "Соцсети"] },
  { id: "license", only: "repo", shelf: "community", type: "license", name: ["License", "Лицензия"] },
  { id: "footer", only: "repo", shelf: "community", type: "text", icon: "article", name: ["Fine print", "Подвал"], title: ["Fine print", "Подвал"], look: { heading: "none", surface: "outline" }, data: (w) => ({ markdown: w("© {{year}} {{owner}}. {{repo}} is released under the {{license}} license.", "© {{year}} {{owner}}. {{repo}} распространяется по лицензии {{license}}.") }),
    parts: (w) => [{ type: "badges", title: "", data: { items: facts(w).items.slice(0, 3) } as CardPart["data"] }] },
  // Profile
  { id: "projects", only: "profile", shelf: "start", type: "projects", name: ["Project cards", "Карточки проектов"] },
  { id: "feature", only: "profile", shelf: "start", type: "projects", icon: "star", name: ["One project up front", "Один проект впереди"], title: ["What I work on", "Над чем работаю"], data: () => ({ layout: "feature", count: 3, topics: true }) },
  { id: "projectrows", only: "profile", shelf: "start", type: "projects", icon: "view_agenda", name: ["Project list", "Список проектов"], title: ["Latest work", "Последние работы"], data: () => ({ layout: "rows", source: "recent", count: 4 }) },
  { id: "projectchips", only: "profile", shelf: "start", type: "projects", icon: "label", name: ["Project chips", "Чипы проектов"], data: () => ({ layout: "chips", count: 8 }) },
  { id: "bio", only: "profile", shelf: "start", type: "text", icon: "format_size", name: ["Big intro", "Крупное вступление"], title: ["Hey, I'm {{login}}", "Привет, я {{login}}"], look: { heading: "large" }, data: (w) => ({ layout: "lead", markdown: w("One or two sentences about what I do. Mostly {{language}} these days.", "Одно-два предложения о том, чем я занимаюсь. Сейчас в основном {{language}}.") }) },
  { id: "about", only: "profile", shelf: "start", type: "list", icon: "person", name: ["About me", "Обо мне"], title: ["About me", "Обо мне"], look: { icon: "person" } },
  { id: "facts", only: "profile", shelf: "start", type: "badges", name: ["Fact badges", "Бейджи с фактами"], look: { heading: "none", surface: "none", align: "center" }, data: (w) => ({ align: "center", items: [{ icon: "star", label: w("Stars", "Звёзды"), value: "{{stars}}", tone: "primary" }, { icon: "code", label: w("Mostly", "В основном"), value: "{{language}}", tone: "secondary" }, { icon: "local_fire_department", label: w("Streak", "Серия"), value: "{{streak}}", tone: "tertiary" }, { icon: "group", label: w("Followers", "Подписчики"), value: "{{followers}}", tone: "neutral" }] }) },
  { id: "contact", only: "profile", shelf: "start", type: "links", name: ["Links", "Ссылки"], data: (w) => ({ layout: "grid", items: [{ icon: "book_2", label: w("All repositories", "Все репозитории"), url: "https://github.com/{{login}}?tab=repositories" }, { icon: "star", label: w("Starred", "Избранное"), url: "https://github.com/{{login}}?tab=stars" }] }) },
  { id: "heatmap", only: "profile", shelf: "numbers", type: "activity", name: ["Contribution map", "Карта вкладов"], data: () => ({ layout: "heatmap" }) },
  { id: "months", only: "profile", shelf: "numbers", type: "activity", icon: "bar_chart", name: ["Months", "По месяцам"], title: ["The year so far", "Год по месяцам"], data: () => ({ layout: "months" }) },
  { id: "days", only: "profile", shelf: "numbers", type: "activity", icon: "trending_up", name: ["Last days", "Последние дни"], title: ["Last 30 days", "Последние 30 дней"], data: () => ({ layout: "bars" }) },
  { id: "calendar", only: "profile", shelf: "numbers", type: "activity", icon: "calendar_month", name: ["Three weeks", "Три недели"], title: ["Last three weeks", "Последние три недели"], data: () => ({ layout: "calendar" }) },
  { id: "streak", only: "profile", shelf: "numbers", type: "tiles", icon: "local_fire_department", name: ["Streak", "Серия"], title: ["Streak", "Серия"], look: { icon: "local_fire_department", surface: "tint" }, data: (w) => ({ layout: "big", tiles: [{ kind: "streak", label: w("Current streak", "Текущая серия"), unit: w("days", "дн.") }, { kind: "longest", label: w("Longest streak", "Самая длинная серия"), unit: w("days", "дн.") }] }) },
  { id: "tools", only: "profile", shelf: "content", type: "list", icon: "layers", name: ["Tech stack", "Стек"], title: ["Tech stack", "Стек"], look: { icon: "code" }, data: () => ({ layout: "chips", groups: [{ title: "", items: [{ icon: "code", label: "{{language}}" }, { icon: "brand:react", label: "React" }, { icon: "brand:git", label: "Git" }, { icon: "brand:figma", label: "Figma" }, { icon: "brand:docker", label: "Docker" }] }] }) },
  { id: "words", only: "profile", shelf: "content", type: "text", name: ["Text", "Текст"], title: ["Now", "Сейчас"], data: (w) => ({ markdown: w("Write anything here. **Bold**, *italic*, `code` and lists all work, and tags such as {{stars}} fill themselves in.\n\n- Building something new\n- Learning on the way", "Пишите что угодно. Работают **жирный**, *курсив*, `код` и списки, а теги вроде {{stars}} подставятся сами.\n\n- Делаю что-то новое\n- Учусь по дороге") }) },
  { id: "hello", only: "profile", shelf: "community", type: "cta", icon: "mail", name: ["Say hello", "Написать мне"], title: ["Want to work together?", "Сделаем что-нибудь вместе?"], look: { surface: "tint" }, data: (w) => ({ icon: "mail", layout: "banner", align: "left", body: w("My inbox is open.", "Пишите, я на связи."), buttons: [{ label: w("Say hello", "Написать"), url: "mailto:you@example.com", style: "filled" }] }) },
];

const copy = <T,>(x: T): T => JSON.parse(JSON.stringify(x)) as T;

const pick = (lang: Lang) => (en: string, ru: string) => (lang === "ru" ? ru : en);

export const libraryFor = (mode?: Mode) => LIBRARY.filter((x) => fitsMode(x.type, mode) && (!x.only || x.only === (mode === "repo" ? "repo" : "profile")));

// Data for a type as the demo shows it, with a preset's own data on top. What a profile has no example of
// comes from the demo project.
function dataFor(type: CardType, lang: Lang, own: object = {}, mode?: Mode): RepoCard["data"] {
  const find = (c: { cards?: RepoCard[] }) => c.cards!.find((k) => k.type === type)?.data;
  const demo = (mode === "repo" ? undefined : find(defaults("", lang))) ?? find(repoDefaults("", "", lang));
  const data = copy({ ...CARDS[type].fresh(lang), ...demo, ...own }) as Record<string, unknown>;
  if (type === "tree") data.source = "auto";
  if (type === "divider") data.id = Math.random().toString(36).slice(2, 8);
  return data as unknown as RepoCard["data"];
}

// What a section starts with: the first preset of its type.
export const starter = (type: CardType, lang: Lang, mode?: Mode) => dataFor(type, lang, libraryFor(mode).find((x) => x.type === type)?.data?.(pick(lang)), mode);

export function fromPreset(x: Preset, lang: Lang, mode?: Mode): RepoCard {
  const w = pick(lang);
  return {
    id: newCardId(),
    type: x.type,
    title: x.title ? w(...x.title) : defaultTitle(x.type, lang),
    ...(x.note ? { note: w(...x.note) } : {}),
    ...(x.look ? { look: { ...x.look } } : {}),
    data: dataFor(x.type, lang, x.data?.(w), mode),
    ...(x.parts ? { parts: x.parts(w).map((part) => ({ ...part, id: newCardId() })) } : {}),
  };
}

// The same card again. A divider names its picture after its own id, so that has to be new as well.
export function duplicate(card: RepoCard): RepoCard {
  const next = copy(card);
  next.id = newCardId();
  if (next.type === "divider") (next.data as { id: string }).id = Math.random().toString(36).slice(2, 8);
  next.parts = next.parts?.map((x) => ({ ...x, id: newCardId() }));
  return next;
}
