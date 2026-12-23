import metrics from "./metrics.json";
import { FONT, FONT_CYR } from "./fontdata";
import type { Icons, Palette, ShapeName } from "./types";

const METRICS = metrics as Record<string, Record<string, number>>;

// Text
export function esc(s: string) {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#x27;");
}

export function textWidth(s: string, size: number, weight = 400) {
  // Between two measured weights the heavier one counts, so text never turns out wider than its room.
  const key = [400, 500, 600, 700].reduce((a, b) => (Math.abs(b - weight) <= Math.abs(a - weight) ? b : a));
  const table = METRICS[String(key)];
  let w = 0;
  for (const c of s) w += table[c] ?? 0.55;
  return w * size;
}

// Code is set in the reader's own monospace font, so widths are estimates: a character is about 0.6 of the size.
export const MONO = "ui-monospace,SFMono-Regular,Menlo,Consolas,'Liberation Mono',monospace";
export const monoWidth = (s: string, size: number) => [...s].length * size * 0.6;

// A word wider than the line is split, so a long address or name never runs out of its box.
export function split(word: string, width: number, measure: (s: string) => number): string[] {
  if (measure(word) <= width) return [word];
  const out: string[] = [];
  let cur = "";
  for (const ch of word) {
    if (cur && measure(cur + ch) > width) {
      // A break after a joint reads better than one in the middle of a name.
      const joint = cur.search(/[-_/.:](?!.*[-_/.:])/);
      const at = joint > cur.length * 0.5 ? joint + 1 : cur.length;
      out.push(cur.slice(0, at));
      cur = cur.slice(at) + ch;
    } else cur += ch;
  }
  if (cur) out.push(cur);
  return out;
}

// Plain text set into as many lines as it takes.
export function wrap(s: string, size: number, width: number, weight = 400): string[] {
  const measure = (x: string) => textWidth(x, size, weight);
  const out: string[] = [];
  let cur = "";
  for (const word of s.split(/\s+/).filter(Boolean).flatMap((x) => split(x, width, measure))) {
    const trial = cur ? `${cur} ${word}` : word;
    if (!cur || measure(trial) <= width) cur = trial;
    else {
      out.push(cur);
      cur = word;
    }
  }
  if (cur || !out.length) out.push(cur);
  return out;
}

// Code set into lines: broken at a space where there is one far enough along, otherwise anywhere.
// The first line may have less room than the ones after it.
export function monoWrap(s: string, size: number, first: number, rest = first): string[] {
  const out: string[] = [];
  let left = [...s];
  for (let n = 0; ; n++) {
    const max = Math.max(4, Math.floor((n ? rest : first) / (size * 0.6)));
    if (left.length <= max) return [...out, left.join("")];
    const space = left.lastIndexOf(" ", max);
    const at = space > max * 0.45 ? space : max;
    out.push(left.slice(0, at).join(""));
    left = left.slice(at);
    while (left[0] === " ") left.shift();
  }
}

export function mix(a: string, b: string, t: number) {
  const pa = [1, 3, 5].map((i) => parseInt(a.slice(i, i + 2), 16));
  const pb = [1, 3, 5].map((i) => parseInt(b.slice(i, i + 2), 16));
  return "#" + pa.map((x, i) => Math.round(x + (pb[i] - x) * t).toString(16).padStart(2, "0")).join("");
}

// Shapes
export const SHAPE_PARAMS: Record<ShapeName, [number, number, number]> = {
  cookie: [9, 0.07, 1],
  cookie12: [12, 0.05, 1],
  clover: [4, 0.2, 1],
  sunny: [8, 0.1, 2.2],
  flower: [8, 0.16, 1],
  pill: [2, 0, 1],
  soft: [4, 0.05, 0.6],
  gem: [6, 0.07, 1.6],
};

export const SHAPE_NAMES = Object.keys(SHAPE_PARAMS) as ShapeName[];
const STEPS = 180;

export function radii(kind: ShapeName) {
  const [n, a, sharp] = SHAPE_PARAMS[kind] ?? SHAPE_PARAMS.cookie;
  const out: number[] = [];
  for (let i = 0; i < STEPS; i++) {
    const t = (2 * Math.PI * i) / STEPS;
    const c = Math.cos(n * t);
    const wave = Math.sign(c) * Math.abs(c) ** (1 / sharp);
    out.push(1 - a + a * wave);
  }
  return out;
}

export function radiiPath(rs: number[], cx: number, cy: number, r: number) {
  const pts = rs.map((k, i) => {
    const t = (2 * Math.PI * i) / rs.length - Math.PI / 2;
    return `${(cx + r * k * Math.cos(t)).toFixed(1)} ${(cy + r * k * Math.sin(t)).toFixed(1)}`;
  });
  return "M" + pts.join(" L") + " Z";
}

export function shape(kind: ShapeName, cx: number, cy: number, r: number) {
  return radiiPath(radii(kind), cx, cy, r);
}

// A shape that turns in place. The outline of most shapes is not centred in its own bounding box, so an
// invisible circle around the true centre gives the group a box to turn in without wandering.
export function turning(kind: ShapeName, cx: number, cy: number, r: number, cls: string, fill: string, extra = "") {
  if (!cls) return `<path d="${shape(kind, cx, cy, r)}" fill="${fill}"${extra}/>`;
  return `<g class="${cls}"><circle cx="${cx}" cy="${cy}" r="${r}" fill="none"/><path d="${shape(kind, cx, cy, r)}" fill="${fill}"${extra}/></g>`;
}

// Icons
export const TEXT_ICON = "text:";

// A text icon is the user's own label (e.g. "TS" or "Hi!") in the icon slot. It can carry options after a bar,
// like "text:TS|font=mono,w=800,bg=solid,shape=clover,z=110": font, weight, a tinted or solid shape behind it, and size.
export interface TextIconStyle {
  font: "sans" | "mono" | "serif";
  weight: 400 | 700 | 800;
  bg: "none" | "tint" | "solid";
  shape: ShapeName;
  scale: number; // percent
}

export const TEXT_DEFAULT: TextIconStyle = { font: "sans", weight: 700, bg: "none", shape: "cookie", scale: 100 };

export function parseTextIcon(name: string): { label: string } & TextIconStyle {
  const body = name.startsWith(TEXT_ICON) ? name.slice(TEXT_ICON.length) : name;
  const bar = body.indexOf("|");
  const label = (bar < 0 ? body : body.slice(0, bar)).trim();
  const out = { label, ...TEXT_DEFAULT };
  if (bar >= 0) {
    for (const pair of body.slice(bar + 1).split(",")) {
      const [k, v] = pair.split("=");
      if (k === "font" && (v === "mono" || v === "serif" || v === "sans")) out.font = v;
      if (k === "w" && [400, 700, 800].includes(Number(v))) out.weight = Number(v) as TextIconStyle["weight"];
      if (k === "bg" && (v === "tint" || v === "solid" || v === "none")) out.bg = v;
      if (k === "shape" && SHAPE_NAMES.includes(v as ShapeName)) out.shape = v as ShapeName;
      if (k === "z" && Number(v) >= 50 && Number(v) <= 160) out.scale = Number(v);
    }
  }
  return out;
}

export function textIconName(label: string, st: Partial<TextIconStyle> = {}) {
  const o = { ...TEXT_DEFAULT, ...st };
  const parts: string[] = [];
  if (o.font !== TEXT_DEFAULT.font) parts.push(`font=${o.font}`);
  if (o.weight !== TEXT_DEFAULT.weight) parts.push(`w=${o.weight}`);
  if (o.bg !== TEXT_DEFAULT.bg) parts.push(`bg=${o.bg}`);
  if (o.bg !== "none" && o.shape !== TEXT_DEFAULT.shape) parts.push(`shape=${o.shape}`);
  if (o.scale !== TEXT_DEFAULT.scale) parts.push(`z=${o.scale}`);
  return TEXT_ICON + label.trim() + (parts.length ? "|" + parts.join(",") : "");
}

export function textIconSize(label: string, size: number) {
  const fit = (size * 0.92) / Math.max(textWidth(label, 1, 700), 0.01);
  return Math.max(size * 0.42, Math.min(size * 0.62, fit)); // long labels may run past the slot rather than become unreadable
}

const SERIF = "Georgia,'Times New Roman',serif";

function tag(s: string) {
  let h = 5381;
  for (let n = 0; n < s.length; n++) h = ((h << 5) + h + s.charCodeAt(n)) | 0;
  return (h >>> 0).toString(36);
}

export function textIconMarkup(name: string, x: number, y: number, size: number, fill: string) {
  const o = parseTextIcon(name);
  if (!o.label) return "";
  const boxed = o.bg !== "none";
  const fs = textIconSize(o.label, boxed ? size * 0.74 : size) * (o.scale / 100);
  const cx = x + size / 2;
  const cy = y + size / 2;
  const family = o.font === "serif" ? SERIF : undefined;
  const text = (color: string) => txt(cx, cy + fs * 0.36, o.label, fs, color, { weight: o.weight, anchor: "middle", mono: o.font === "mono", family });
  if (!boxed) return text(fill);
  const d = shape(o.shape, cx, cy, size * 0.5);
  if (o.bg === "tint") return `<path d="${d}" fill="${fill}" opacity=".18"/>` + text(fill);
  // Solid: the shape is filled and the text is cut out of it.
  const id = `ti${tag(name + x.toFixed(1) + y.toFixed(1) + size)}`;
  const box = `x="${(x - 2).toFixed(1)}" y="${(y - 2).toFixed(1)}" width="${(size + 4).toFixed(1)}" height="${(size + 4).toFixed(1)}"`;
  return `<mask id="${id}" maskUnits="userSpaceOnUse" ${box}><path d="${d}" fill="#fff"/>${text("#000")}</mask><rect ${box} fill="${fill}" mask="url(#${id})"/>`;
}

export function icon(icons: Icons, name: string, x: number, y: number, size: number, fill: string) {
  if (name.startsWith(TEXT_ICON)) return textIconMarkup(name, x, y, size, fill);
  if (name.startsWith("brand:")) {
    const b = icons.brand[name.slice(6)];
    if (!b) return "";
    return `<path d="${b.d}" fill="${fill}" transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${(size / 24).toFixed(4)})"/>`;
  }
  const d = icons.symbol[name];
  if (!d) return "";
  const s = size / 960;
  return `<path d="${d}" fill="${fill}" transform="translate(${x.toFixed(1)} ${(y + 960 * s).toFixed(1)}) scale(${s.toFixed(4)})"/>`;
}

// Svg
export function txt(
  x: number, y: number, s: string, size: number, fill: string,
  o: { weight?: number; cls?: string; delay?: number; anchor?: string; extra?: string; mono?: boolean; family?: string } = {},
) {
  let style = `font-size:${size}px;font-weight:${o.weight ?? 400};`;
  if (o.mono) style += `font-family:${MONO};font-variation-settings:normal;`;
  else if (o.family) style += `font-family:${o.family};font-variation-settings:normal;`;
  if (o.delay !== undefined) style += `animation-delay:${o.delay.toFixed(2)}s;`;
  const c = o.cls ? ` class="${o.cls}"` : "";
  return `<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" fill="${fill}" text-anchor="${o.anchor ?? "start"}" style="${style}"${c}${o.extra ?? ""}>${esc(s)}</text>`;
}

export const lines = (list: string[], x: number, y: number, lh: number, size: number, fill: string, o: Parameters<typeof txt>[5] = {}) => list.map((s, n) => txt(x, y + n * lh, s, size, fill, o)).join("");

export function pop(body: string, delay: number, cls = "pop") {
  return `<g class="${cls}" style="animation-delay:${delay.toFixed(2)}s">${body}</g>`;
}

const CSS = `
.up{animation:up .8s cubic-bezier(.05,.7,.1,1) both}
.pop{transform-box:fill-box;transform-origin:center;animation:pop .6s cubic-bezier(.34,1.56,.64,1) both}
.fade{animation:fade .9s ease both}
.spin{transform-box:fill-box;transform-origin:center;animation:spin 40s linear infinite}
.spin-r{transform-box:fill-box;transform-origin:center;animation:spin 28s linear infinite reverse}
.bob{transform-box:fill-box;transform-origin:center;animation:bob 7s ease-in-out infinite}
.grow{transform-box:fill-box;transform-origin:left center;animation:grow 1.1s cubic-bezier(.2,0,0,1) both}
.wght{animation:wght 1.6s cubic-bezier(.2,0,0,1) .2s both}
.wave{animation:wave 2.4s linear infinite}
.blink{animation:blink 1s step-end infinite}
@keyframes blink{50%{opacity:0}}
@keyframes up{from{opacity:0;transform:translateY(14px)}to{opacity:1;transform:none}}
@keyframes pop{from{opacity:0;transform:scale(.6)}to{opacity:1;transform:scale(1)}}
@keyframes fade{from{opacity:0}to{opacity:1}}
@keyframes spin{to{transform:rotate(360deg)}}
@keyframes bob{0%,100%{transform:translateY(0) rotate(0)}50%{transform:translateY(-10px) rotate(12deg)}}
@keyframes grow{from{transform:scaleX(0)}to{transform:scaleX(1)}}
@keyframes wght{from{font-variation-settings:'ROND' 100,'wght' 400}to{font-variation-settings:'ROND' 100,'wght' 760}}
@keyframes wave{from{transform:translateX(0)}to{transform:translateX(-48px)}}
@media (prefers-reduced-motion:reduce){*{animation:none!important}}`;

// Shows one window of a larger drawing when a view is given. The window is stretched to the pixel grid, so
// neighbouring windows meet without a hairline between them.
export function svg(w: number, h: number, body: string, title: string, motion = true, extra = "", view?: { x: number; y: number }) {
  const cyr = /[Ѐ-ӿ]/.test(body)
    ? `@font-face{font-family:R;src:url(data:font/woff2;base64,${FONT_CYR}) format('woff2');font-weight:400 800}`
    : "";
  const fonts = body.includes("<text")
    ? `@font-face{font-family:G;src:url(data:font/woff2;base64,${FONT}) format('woff2');font-weight:400 800}` + cyr
    : "";
  const css =
    fonts +
    `text{font-family:G,R,'Google Sans','Segoe UI',Roboto,sans-serif;font-variation-settings:'ROND' 100}` +
    CSS +
    extra +
    (motion ? "" : "*{animation:none!important}");
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" ` +
    `width="${+w.toFixed(2)}" height="${+h.toFixed(2)}" viewBox="${view ? `${view.x} ${view.y}` : "0 0"} ${+w.toFixed(2)} ${+h.toFixed(2)}"${view ? ' preserveAspectRatio="none"' : ""} role="img" aria-label="${esc(title)}">` +
    `<title>${esc(title)}</title><style>${css}</style>${body}</svg>`
  );
}

// A label with an optional icon. One that is wider than its place gets more lines instead.
export function chip(
  icons: Icons, p: Palette, x: number, y: number, label: string,
  o: { icon?: string; delay?: number; h?: number; size?: number; style?: "tonal" | "outlined"; max?: number } = {},
): [string, number, number] {
  const size = o.size ?? 15;
  const pad = 14;
  const lead = pad + (o.icon ? 26 : 0);
  const text = wrap(label, size, Math.max(40, (o.max ?? Infinity) - lead - pad), 500);
  const lh = Math.round(size * 1.3);
  const row = o.h ?? 36;
  const h = row + (text.length - 1) * lh;
  const w = lead + pad + Math.max(...text.map((t) => textWidth(t, size, 500)));
  const tonal = o.style === "tonal";
  const bg = tonal
    ? `<rect x="${x}" y="${y}" width="${w.toFixed(1)}" height="${h}" rx="10" fill="${p.secondaryContainer}"/>`
    : `<rect x="${x + 0.5}" y="${y + 0.5}" width="${(w - 1).toFixed(1)}" height="${h - 1}" rx="10" fill="${p.surfaceContainerLow}" stroke="${p.outlineVariant}"/>`;
  const body =
    bg +
    (o.icon ? icon(icons, o.icon, x + pad, y + (row - 18) / 2, 18, p.primary) : "") +
    lines(text, x + lead, y + row / 2 + size * 0.36, lh, size, tonal ? p.onSecondaryContainer : p.onSurfaceVariant, { weight: 500 });
  return [pop(body, o.delay ?? 0), w, h];
}
