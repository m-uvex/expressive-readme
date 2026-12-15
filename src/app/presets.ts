import { blocksFor, REPO_BLOCKS, type BlockId, type Config } from "../render";

const ALL: BlockId[] = ["hero", "socials", "about", "stack", "projects", "stats", "overview", "contrib", "heatmap", "streak", "wave", "buttons"];

export const PRESETS: Record<"full" | "minimal" | "showcase" | "numbers", BlockId[]> = {
  full: ALL,
  minimal: ["hero", "socials", "about", "wave"],
  showcase: ["hero", "socials", "projects", "stack", "wave", "buttons"],
  numbers: ["hero", "socials", "stats", "streak", "wave"],
};

export const REPO_PRESETS: Record<"full" | "minimal" | "setup" | "overview", BlockId[]> = {
  full: REPO_BLOCKS.filter((b) => b !== "socials"),
  minimal: ["hero", "buttons", "install", "usage", "license"],
  setup: ["hero", "install", "build", "usage", "shortcuts", "license"],
  overview: ["hero", "buttons", "repostats", "features", "languages", "wave", "license"],
};

export type PresetId = string;

export const presetsFor = (c: Config): Record<string, BlockId[]> => (c.mode === "repo" ? REPO_PRESETS : PRESETS);

export function applyPreset(c: Config, id: PresetId): Config {
  const all = blocksFor(c.mode);
  const shown = presetsFor(c)[id] ?? all;
  const dividers = c.order.filter((b) => b.startsWith("divider-"));
  const off = all.filter((b) => !shown.includes(b));
  return { ...c, order: [...shown, ...off, ...dividers], hidden: [...off, ...c.hidden.filter((b) => b.startsWith("divider-"))] };
}

export function activePreset(c: Config): PresetId | null {
  const shown = c.order.filter((b) => !c.hidden.includes(b) && !b.startsWith("divider-")).join();
  const presets = presetsFor(c);
  return Object.keys(presets).find((k) => presets[k].join() === shown) ?? null;
}
