export type BlockId = "hero" | "about" | "stack" | "projects" | "stats" | "streak" | "socials" | "wave" | "buttons" | "overview" | "contrib" | "heatmap" | `divider-${string}`;
export type DividerShape = "line" | "dashed" | "dotted" | "wave" | "zigzag";
export type Align = "left" | "center" | "right";
export type ShapeName = "cookie" | "cookie12" | "clover" | "sunny" | "flower" | "pill" | "soft" | "gem";
export type AvatarMotion = "halo" | "spin" | "none"; // spinning shape behind, spinning avatar, still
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
  login: string;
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
    avatarShape: ShapeName;
    avatarMotion?: AvatarMotion;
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
    stars: string;
    contributions: string;
    repos: string;
    followers: string;
    calendar: string;
    weekdays: string;
    languages: string;
    showLanguages: boolean;
  };
  streak: { title: string; current: string; longest: string; days: string };
  socials: {
    items: Social[];
    variant: "icon" | "chip";
    fill: "tonal" | "filled" | "outlined" | "brand";
    shape?: ShapeName;
    card?: boolean;
  };
  buttons: { items: LinkButton[]; card?: boolean };
  overview: { title: string; caption: string };
  contrib: { title: string; caption: string };
  heatmap: { title: string; caption: string };
  dividers: Divider[]; // each one is a block named divider-<id>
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

export interface Data {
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
