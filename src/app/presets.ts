import { blocksFor, REPO_BLOCKS, type BlockId, type Config } from "../render";

const ALL: BlockId[] = ["hero", "socials", "about", "stack", "projects", "stats", "overview", "contrib", "heatmap", "streak", "divider-wave", "buttons"];

export const PRESETS: Record<"full" | "minimal" | "showcase" | "numbers", BlockId[]> = {
  full: ALL,
  minimal: ["hero", "socials", "about", "divider-wave"],
  showcase: ["hero", "socials", "projects", "stack", "divider-wave", "buttons"],
  numbers: ["hero", "socials", "stats", "streak", "divider-wave"],
};

export const REPO_PRESETS: Record<"full" | "minimal" | "setup" | "overview", BlockId[]> = {
  full: REPO_BLOCKS.filter((b) => b !== "socials"),
  minimal: ["hero", "buttons", "install", "usage", "license"],
  setup: ["hero", "install", "build", "usage", "shortcuts", "license"],
  overview: ["hero", "buttons", "repostats", "features", "screenshots", "languages", "divider-wave", "license"],
};

export type PresetId = string;

export const presetsFor = (c: Config): Record<string, BlockId[]> => (c.mode === "repo" ? REPO_PRESETS : PRESETS);

export function applyPreset(c: Config, id: PresetId): Config {
  const all = blocksFor(c.mode);
  // A preset may name a divider the setup no longer has; other dividers keep their place at the end.
  const shown = (presetsFor(c)[id] ?? all).filter((b) => !b.startsWith("divider-") || c.order.includes(b));
  const extra = c.order.filter((b) => b.startsWith("divider-") && !shown.includes(b));
  const off = all.filter((b) => !b.startsWith("divider-") && !shown.includes(b));
  return { ...c, order: [...shown, ...off, ...extra], hidden: [...off, ...c.hidden.filter((b) => extra.includes(b))] };
}

export function activePreset(c: Config): PresetId | null {
  const plain = (list: BlockId[]) => list.filter((b) => !b.startsWith("divider-")).join();
  const shown = plain(c.order.filter((b) => !c.hidden.includes(b)));
  const presets = presetsFor(c);
  return Object.keys(presets).find((k) => plain(presets[k]) === shown) ?? null;
}
