import { CARD_TYPES, type CardType, type Config } from "../render";

// A template is a set of card types: applying it hides every card whose type is not in the set.
const PRESETS: Record<"full" | "minimal" | "showcase" | "numbers", CardType[]> = {
  full: CARD_TYPES,
  minimal: ["hero", "socials", "list", "divider"],
  showcase: ["hero", "socials", "projects", "list", "gallery", "divider", "buttons"],
  numbers: ["hero", "socials", "tiles", "activity", "languages", "divider"],
};

const REPO_PRESETS: Record<"full" | "minimal" | "setup" | "overview", CardType[]> = {
  full: CARD_TYPES.filter((x) => x !== "socials"),
  minimal: ["hero", "buttons", "commands", "license"],
  setup: ["hero", "commands", "tree", "shortcuts", "license"],
  overview: ["hero", "buttons", "tiles", "list", "gallery", "languages", "divider", "license"],
};

export const presetsFor = (c: Config): Record<string, readonly CardType[]> => (c.mode === "repo" ? REPO_PRESETS : PRESETS);

export function applyPreset(c: Config, id: string): Config {
  const types = presetsFor(c)[id] ?? CARD_TYPES;
  return { ...c, cards: (c.cards ?? []).map((k) => ({ ...k, hidden: k.type !== "hero" && !types.includes(k.type) })) };
}

export function activePreset(c: Config): string | null {
  const presets = presetsFor(c);
  const cards = (c.cards ?? []).filter((k) => k.type !== "hero");
  return Object.keys(presets).find((id) => cards.every((k) => !!k.hidden === !presets[id].includes(k.type))) ?? null;
}
