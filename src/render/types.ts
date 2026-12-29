export type Mode = "profile" | "repo";
export type RepoBlockId = "repostats" | "features" | "screenshots" | "install" | "build" | "usage" | "shortcuts" | "architecture" | "languages" | "contributing" | "license";
export type BlockId = "hero" | "about" | "stack" | "projects" | "stats" | "streak" | "socials" | "buttons" | "overview" | "contrib" | "heatmap" | RepoBlockId | `divider-${string}`;

// The cards of a README: instances of a type, several per type except the hero.
export type CardType =
  | "hero" | "tiles" | "list" | "gallery" | "commands" | "tree" | "shortcuts" | "languages"
  | "contributing" | "license" | "socials" | "buttons" | "text" | "cta" | "links" | "divider"
  | "badges" | "table" | "progress" | "projects" | "activity";

// How a card is dressed. Every field is optional, and an absent look is the classic full-width card.
export type CardSurface = "low" | "high" | "tint" | "solid" | "outline" | "none";
export type CardHeading = "badge" | "plain" | "large" | "none";
export interface CardLook {
  width?: "full" | "half"; // two halves in a row sit side by side
  surface?: CardSurface;
  accent?: "primary" | "secondary" | "tertiary"; // the colour family the card is drawn in
  heading?: CardHeading;
  align?: "left" | "center"; // where the heading sits
  icon?: string; // heading icon, instead of the type's own
  shape?: ShapeName; // the shape behind that icon
  corner?: "round" | "soft" | "square";
  url?: string; // makes the picture a link in the README, apart from the parts that have links of their own
}

// A further section inside a card. Any type with a body can be one.
export interface CardPart {
  id: string;
  type: CardType;
  title?: string;
  data: RepoCard["data"];
}

export interface CommandGroup {
  label: string; // shown as the group's name and the copy block's heading
  language: string; // the fence label, e.g. bash
  caption?: string; // optional line under the label
  lines: string[];
}

export interface DecorItem {
  shape: ShapeName;
  x: number;
  y: number;
  size: number;
  tone?: "primaryContainer" | "secondaryContainer" | "tertiaryContainer" | "primary";
  motion?: "spin" | "spin-r" | "bob" | "none";
  rot?: number; // degrees
  opacity?: number;
}

export interface TilesData {
  tiles: Tile[];
  noRelease: string;
  passing: string;
  failing: string;
  running: string;
  showBuild: boolean;
  showDate: boolean;
  showTopics: boolean;
  layout?: "tiles" | "big" | "strip";
  columns?: number; // 0 or absent: as many as fit
}

export interface ListData {
  groups: Group[];
  source?: "manual" | "todo"; // todo: the items are read from the repository's to-do files on every render
  files?: string; // which files, split with commas; empty looks in the usual places
  hideDone?: boolean; // to-do files only
  layout?: "rows" | "columns" | "cards" | "chips" | "steps" | "checks";
}

export interface GalleryData {
  caption: string;
  layout: "carousel" | "fade" | "deck" | "flow" | "film" | "reveal" | "window" | "grid" | "wide" | "phones";
  fit?: "cover" | "contain";
  captionAt?: "over" | "top" | "under" | "center"; // on the picture at the bottom or top, or below it, left or centered
  captionOff?: boolean;
  items: Shot[];
  start?: number; // which picture is shown first; set while leafing through, never saved
  phase?: number; // seconds of its turn that have passed already
}

export interface CommandsData {
  layout?: "panels" | "terminal" | "steps";
  copy?: "button" | "block" | "none"; // block: GitHub's own code block, written under the card
  caption: string;
  groups: CommandGroup[];
}

export interface TreeData {
  tree: string;
  source?: "auto" | "manual"; // auto: the tree is re-read from the repository on every render
}

export interface ShortcutsData {
  layout?: "auto" | "rows";
  items: Shortcut[];
}

export interface ContributingData {
  layout?: "cards" | "rows";
  columns?: number;
  cards: InfoCard[];
}

export interface LicenseData {
  name: string;
  text: string;
  url?: string;
}

export interface TextCardData {
  layout?: "note" | "lead" | "quote";
  markdown: string; // a small subset: paragraphs, bullets, **bold**, `code`, [links](url), > [!NOTE] alerts
}

export interface CtaButton {
  label: string;
  url: string;
  style: "filled" | "tonal" | "outlined";
}

export interface CtaData {
  body: string;
  icon: string;
  buttons: CtaButton[];
  align: Align;
  compact?: boolean; // label only, no body
  layout?: "stack" | "banner";
}

export interface LinksData {
  layout?: "rows" | "grid" | "chips";
  items: { icon: string; label: string; url: string }[];
}

export interface LanguagesData {
  layout?: "bar" | "donut" | "rings" | "tiles" | "bubbles" | "columns" | "dots" | "chips" | "rows";
  count?: number; // how many at most
  skip?: string; // names to leave out, split with commas
}

export interface ProjectsData {
  layout?: "cards" | "feature" | "rows" | "chips";
  source: "pinned" | "recent" | "manual"; // pinned: by stars; recent: by last change
  count?: number; // automatic sources only
  forks?: boolean; // automatic sources only: forks as well
  topics?: boolean;
  repos: string[]; // manual: the names, in order
  custom: CustomRepo[];
  overrides: Record<string, Override>;
  empty: string;
  fork: string;
}

export interface ActivityData {
  layout?: "heatmap" | "bars" | "months" | "calendar";
  weeks: number; // heatmap
  days: number; // bars
  months: number; // months
  values: boolean; // months: the numbers over the bars
  cell: CellShape; // heatmap
  legend: boolean; // heatmap
  weekdays: string; // calendar: seven letters from Sunday
}

export type BadgeTone = "primary" | "secondary" | "tertiary" | "neutral";
export interface BadgesData {
  align?: "left" | "center";
  items: { icon: string; label: string; value: string; tone?: BadgeTone; url?: string }[];
}

export interface TableData {
  rows: string; // one row per line, cells split with |, the first line is the header
}

export interface ProgressData {
  items: { label: string; value: string; note?: string }[]; // value: 0 to 100
}

export interface RepoCard {
  id: string;
  type: CardType;
  title?: string; // user-editable card title; falls back to the type's default
  hidden?: boolean;
  note?: string; // a line under the heading
  look?: CardLook;
  parts?: CardPart[]; // further sections, stacked under the card's own content
  // The payload of the type. Narrowed per card in the editors and renderers.
  data:
    | Config["hero"]
    | TilesData | ListData | GalleryData | CommandsData | TreeData | ShortcutsData
    | ContributingData | LicenseData | TextCardData | CtaData | LinksData | Divider
    | LanguagesData | BadgesData | TableData | ProgressData | ProjectsData | ActivityData
    | Config["socials"] | Config["buttons"]
    | Record<string, never>;
}

// README languages: the default locale lives in the config itself, the others are deep text overrides on top of it.
export interface I18n {
  locales: string[]; // includes the default
  default: string;
  switcher?: "chips" | "details";
  overrides: Record<string, unknown>; // locale -> deep partial of the text fields
}
export type DividerShape = "line" | "dashed" | "dotted" | "wave" | "zigzag" | "shapes" | "fade";
export type Align = "left" | "center" | "right";
export type ShapeName = "cookie" | "cookie12" | "clover" | "sunny" | "flower" | "pill" | "soft" | "gem";
export type AvatarMotion = "halo" | "spin" | "both" | "same" | "none"; // shape behind, mask (picture stays upright), both opposite, both the same way, still
export type AvatarSource = "github" | "icon" | "upload";
export type TileKind = "stars" | "contributions" | "repos" | "followers" | "streak" | "longest" | "forks" | "issues" | "release" | "watchers" | "license" | "language" | "size" | "updated" | "custom";
export type CellShape = "square" | "round" | "dot";
export type SchemeName = "tonalSpot" | "vibrant" | "expressive" | "fidelity" | "monochrome";
export type Lang = "en" | "ru";

export interface Item {
  icon: string;
  label: string;
  text?: string; // a second line, where the layout has room for one
  done?: boolean; // checklists only
  url?: string; // makes the whole item a link
}

export interface Group {
  title: string;
  items: Item[];
}

// One figure in a stat card: a kind that supplies the number, or custom text.
export interface Tile {
  kind: TileKind;
  label: string;
  value?: string; // custom tiles only
  icon?: string; // overrides the default icon of the kind
  unit?: string; // after the number, such as "days"
  url?: string; // instead of the page the figure comes from
}

// A card with an icon, a heading and a paragraph.
// A screenshot. The picture is kept inside the setup as a data URL,
// because a README image cannot load other files. A shot can also name a path in the
// repository instead; it is fetched and embedded at render time (app, CLI, CI).
export interface Shot {
  image?: string;
  path?: string; // repository-relative path on the default branch
  caption: string;
  url?: string;
}
export interface InfoCard {
  icon: string;
  title: string;
  text: string;
  url?: string;
}

export interface LinkButton extends Item {
  url: string;
  style: "filled" | "tonal";
}

export interface Social {
  icon: string;
  url: string;
}

export interface Override {
  title?: string; // shown instead of the name of the repository
  text?: string;
  icon?: string;
  shape?: ShapeName;
}

export interface Config {
  version: 1 | 2;
  mode?: Mode; // profile when absent: saved setups from before repository mode
  login: string; // GitHub user or organization; in repository mode, the owner of the repository
  repoName?: string;
  kind?: "user" | "org"; // organization: README goes to <org>/.github under profile/
  seed: string;
  seedFromAvatar?: boolean;
  scheme: SchemeName;
  motion: boolean;
  iconFill?: boolean;
  order: BlockId[];
  hidden: BlockId[];
  cards?: RepoCard[]; // the cards, in order; version 1 kept them in the fields below instead
  i18n?: I18n; // extra README languages
  textReadme?: string; // hand-edited words of the Text README at the end; absent builds them from the cards
  hero: {
    greeting: string;
    name: string;
    subtitle: string;
    typing: boolean;
    avatarShape: ShapeName; // the mask the picture is cut with
    haloShape?: ShapeName; // the shape behind it; follows the mask when absent
    avatarMotion?: AvatarMotion;
    avatarSource?: AvatarSource; // GitHub picture, an icon, or an uploaded image
    avatarIcon?: string;
    avatarImage?: string; // uploaded picture as a data URL
    chips: Item[];
    decor?: DecorItem[]; // the decorative shapes around the header; absent means the classic three
    url?: string; // where a click on the header leads
  };
  about: { title: string; groups: Group[]; items?: Item[] }; // items: legacy, moved into groups by withDefaults
  stack: { title: string; groups: Group[] };
  projects: {
    source: "pinned" | "manual";
    repos: string[];
    custom: CustomRepo[];
    overrides: Record<string, Override>;
    empty: string;
    fork: string;
  };
  stats: {
    title: string;
    tiles: Tile[];
    calendar: string;
    weekdays: string;
    languages: string;
    showCalendar: boolean;
    showLanguages: boolean;
  };
  streak: { title: string; tiles: Tile[]; days: string };
  socials: {
    items: Social[];
    variant: "icon" | "chip";
    fill: "tonal" | "filled" | "outlined" | "brand";
    shape?: ShapeName;
    card?: boolean;
  };
  buttons: { items: LinkButton[]; card?: boolean };
  overview: { title: string; caption: string; tiles: Tile[]; showStrip: boolean; days: number };
  contrib: { title: string; caption: string; months: number; values: boolean };
  heatmap: { title: string; caption: string; weeks: number; cell: CellShape; legend: boolean };
  dividers: Divider[]; // each one is a block named divider-<id>
  repostats: { title: string; tiles: Tile[]; noRelease: string; passing: string; failing: string; running: string; showBuild: boolean; showDate: boolean; showTopics: boolean };
  features: { title: string; groups: Group[] };
  install: CodeCard;
  build: CodeCard;
  usage: CodeCard;
  shortcuts: { title: string; items: Shortcut[] };
  screenshots: { title: string; caption: string; layout: "carousel" | "grid"; items: Shot[] };
  architecture: { title: string; tree: string; items?: Entry[] }; // items: legacy, moved into the tree by withDefaults
  languages: { title: string };
  contributing: { title: string; cards: InfoCard[]; contributeTitle?: string; text?: string; translateTitle?: string; translate?: string }; // the last four: legacy
  license: { title: string; name: string; text: string };
}

// A card with a short caption and a block of commands.
export interface CodeCard {
  title: string;
  caption: string;
  lines: string[];
}

export interface Shortcut {
  keys: string; // "Ctrl+K"
  label: string;
}

export interface Entry {
  name: string;
  text: string;
}

export interface Divider {
  id: string;
  shape: DividerShape;
  align: Align;
  text: string;
  icon: string;
  look?: DividerLook; // how the label is dressed
}

export type DividerLook = "pill" | "solid" | "outline" | "plain" | "badge" | "large";

export interface CustomRepo {
  name: string;
  url: string;
  text: string;
  language: string;
}

export interface Repo {
  name: string;
  url: string;
  text: string;
  fork: boolean;
  stars: number;
  language: string | null;
  topics: string[];
  external?: boolean; // outside GitHub: no star count
}

export interface Day {
  c: number;
  day: number;
  today?: boolean;
}

export interface RepoInfo {
  forks: number;
  issues: number;
  watchers?: number;
  size?: number; // KB
  updated?: string; // ISO date of the last push
  language?: string;
  license: string;
  release: { tag: string; date: string } | null;
  ci: { state: "passing" | "failing" | "running" } | null;
  topics: string[];
  branch?: string;
  description?: string;
  homepage?: string;
  url?: string;
}

export interface Data {
  repo?: RepoInfo; // repository mode: the figures behind the stats card
  stars: number;
  contributions: number;
  repos: number;
  followers: number;
  languages: [string, number][];
  days: (Day | null)[][];
  series: number[]; // daily contributions for the last 366 days, oldest first, ending today
  streak: { current: number; longest: number };
  pins: Repo[];
  all: Repo[];
  linked?: Record<string, Repo>; // GitHub repositories added by address, by "owner/name" in lower case
}

export interface Icons {
  symbol: Record<string, string>;
  brand: Record<string, { t: string; d: string; c?: string }>;
}

export type Palette = Record<string, string>;
