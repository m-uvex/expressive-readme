import type { DecorItem } from "./types";

// Ready-made backgrounds for the header. A setup stores the shapes themselves, so one made by hand
// in an earlier version keeps rendering as it was.
export const DECOR_PRESETS: { id: string; name: [string, string]; items: DecorItem[] }[] = [
  {
    id: "classic", name: ["Classic", "Классика"],
    items: [
      { shape: "flower", x: 780, y: 30, size: 150, tone: "primaryContainer", motion: "spin" },
      { shape: "clover", x: 690, y: 292, size: 62, tone: "tertiaryContainer", motion: "bob" },
      { shape: "sunny", x: 812, y: 236, size: 34, tone: "secondaryContainer", motion: "spin-r" },
    ],
  },
  {
    id: "bloom", name: ["Bloom", "Цветок"],
    items: [
      { shape: "clover", x: 770, y: 150, size: 230, tone: "secondaryContainer", motion: "spin", opacity: 0.55 },
      { shape: "flower", x: 770, y: 150, size: 140, tone: "primaryContainer", motion: "spin-r" },
      { shape: "sunny", x: 770, y: 150, size: 62, tone: "tertiaryContainer", motion: "spin" },
    ],
  },
  {
    id: "corners", name: ["Corners", "Углы"],
    items: [
      { shape: "cookie12", x: 840, y: 0, size: 130, tone: "primaryContainer", motion: "spin" },
      { shape: "sunny", x: 840, y: 300, size: 92, tone: "tertiaryContainer", motion: "spin-r" },
      { shape: "flower", x: 0, y: 0, size: 76, tone: "secondaryContainer", motion: "spin-r" },
      { shape: "clover", x: 0, y: 300, size: 76, tone: "primaryContainer", motion: "spin" },
    ],
  },
  {
    id: "bubbles", name: ["Bubbles", "Пузыри"],
    items: [
      { shape: "pill", x: 792, y: 70, size: 88, tone: "primaryContainer", motion: "bob" },
      { shape: "pill", x: 716, y: 250, size: 44, tone: "secondaryContainer", motion: "bob" },
      { shape: "pill", x: 806, y: 214, size: 30, tone: "tertiaryContainer", motion: "bob" },
      { shape: "pill", x: 676, y: 40, size: 18, tone: "tertiaryContainer", motion: "bob" },
      { shape: "pill", x: 764, y: 282, size: 14, tone: "primary", motion: "bob" },
    ],
  },
  {
    id: "confetti", name: ["Confetti", "Конфетти"],
    items: [
      { shape: "cookie", x: 610, y: 34, size: 16, tone: "primaryContainer", motion: "spin" },
      { shape: "sunny", x: 700, y: 66, size: 22, tone: "tertiaryContainer", motion: "spin-r" },
      { shape: "flower", x: 782, y: 38, size: 28, tone: "primaryContainer", motion: "spin" },
      { shape: "clover", x: 804, y: 128, size: 20, tone: "secondaryContainer", motion: "bob" },
      { shape: "gem", x: 752, y: 178, size: 14, tone: "primary", motion: "spin-r" },
      { shape: "sunny", x: 794, y: 234, size: 26, tone: "tertiaryContainer", motion: "spin" },
      { shape: "cookie12", x: 700, y: 282, size: 18, tone: "primaryContainer", motion: "bob" },
      { shape: "clover", x: 38, y: 34, size: 16, tone: "tertiaryContainer", motion: "bob" },
      { shape: "flower", x: 32, y: 262, size: 14, tone: "secondaryContainer", motion: "spin" },
    ],
  },
  { id: "none", name: ["None", "Без фигур"], items: [] },
];

export const DEFAULT_DECOR = DECOR_PRESETS[0].items;

const same = (a: DecorItem[], b: DecorItem[]) =>
  a.length === b.length && a.every((x, n) => (["shape", "x", "y", "size", "tone", "motion", "rot", "opacity"] as const).every((k) => x[k] === b[n][k]));

// Which preset a header wears; null when its shapes were arranged by hand.
export const decorPreset = (items?: DecorItem[]) => (items ? DECOR_PRESETS.find((x) => same(x.items, items))?.id ?? null : "classic");
