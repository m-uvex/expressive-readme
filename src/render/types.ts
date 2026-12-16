export type Mode = "profile" | "repo";
export type RepoBlockId = "repostats" | "features" | "screenshots" | "install" | "build" | "usage" | "shortcuts" | "architecture" | "languages" | "contributing" | "license";
export type BlockId = "hero" | "about" | "stack" | "projects" | "stats" | "streak" | "socials" | "buttons" | "overview" | "contrib" | "heatmap" | RepoBlockId | `divider-${string}`;
export type DividerShape = "line" | "dashed" | "dotted" | "wave" | "zigzag";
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
}

// A card with an icon, a heading and a paragraph.
// A screenshot. The picture is kept inside the setup as a data URL,
// because a README image cannot load other files.
export interface Shot {
  image: string;
  caption: string;
}
export interface InfoCard {
  icon: string;
  title: string;
  text: string;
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
  text?: string;
  icon?: string;
  shape?: ShapeName;
}

export interface Config {
  version: 1;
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
}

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
}

export interface Icons {
  symbol: Record<string, string>;
  brand: Record<string, { t: string; d: string; c?: string }>;
}

export type Palette = Record<string, string>;
