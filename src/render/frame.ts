import { W, type Ctx } from "./blocks";
import { icon, lines as rows, mix, MONO, esc, monoWidth, pop, shape, split, svg, textWidth, txt, wrap } from "./kit";
import { plainPieces, piece, shiftPieces, type Hot } from "./cut";
import type { CardLook, CardSurface, Palette } from "./types";

// Every repository card is a frame around one or more sections. A section draws itself into a box of a
// given width, starting at 0,0, and reports its height; the frame adds the surface, the heading and the padding.

export const HALF = 412;

export interface Box {
  w: number;
  uid: string; // keeps clip paths apart when several sections share a picture
  head?: { title: string; icon: string; look: CardLook }; // set when the section draws the card's heading itself
}

export interface Drawn {
  body: string;
  h: number;
  hot?: Hot[]; // clickable areas
  css?: string; // keyframes of its own
}

// A drawing moved into place, together with its clickable areas.
export function shifted(d: Drawn, dx: number, dy: number): Drawn {
  return {
    ...d,
    body: `<g transform="translate(${+dx.toFixed(1)} ${+dy.toFixed(1)})">${shiftPieces(d.body, dx, dy)}</g>`,
    hot: d.hot?.map((x) => ({ ...x, x: x.x + dx, y: x.y + dy })),
  };
}

// The palette a look asks for. Sections only ever name roles, so changing what the roles mean is enough
// to put any section on any surface in any accent.
export function lookPalette(p: Palette, look: CardLook = {}): Palette {
  const q = { ...p };
  const accent = look.accent ?? "primary";
  if (accent !== "primary") {
    const up = accent[0].toUpperCase() + accent.slice(1);
    q.primary = p[accent];
    q.onPrimary = p[`on${up}`];
    q.primaryContainer = p[`${accent}Container`];
    q.onPrimaryContainer = p[`on${up}Container`];
    if (accent === "tertiary") {
      q.tertiary = p.primary;
      q.tertiaryContainer = p.primaryContainer;
      q.onTertiaryContainer = p.onPrimaryContainer;
    }
  }
  if (look.surface === "high") {
    q.surfaceContainerLow = p.surfaceContainerHigh;
    q.surfaceContainer = p.surfaceContainerHighest;
    q.surfaceContainerHigh = mix(p.surfaceContainerHighest, p.onSurface, 0.03);
    q.surfaceContainerHighest = mix(p.surfaceContainerHighest, p.onSurface, 0.08);
  }
  if (look.surface === "outline") q.surfaceContainerLow = p.surface;
  if (look.surface === "tint" || look.surface === "solid") {
    const solid = look.surface === "solid";
    const bg = solid ? q.primary : q.primaryContainer;
    const fg = solid ? q.onPrimary : q.onPrimaryContainer;
    const on = (t: number) => mix(bg, fg, t);
    const badge = solid ? [fg, bg] : [q.primary, q.onPrimary];
    Object.assign(q, {
      surfaceContainerLow: bg,
      surfaceContainer: on(0.05),
      surfaceContainerHigh: on(0.1),
      surfaceContainerHighest: on(0.16),
      onSurface: fg,
      onSurfaceVariant: on(0.8),
      outline: on(0.5),
      outlineVariant: on(0.28),
      primary: fg,
      onPrimary: bg,
      primaryContainer: badge[0],
      onPrimaryContainer: badge[1],
      secondary: on(0.6),
      secondaryContainer: on(0.2),
      onSecondaryContainer: fg,
      tertiary: on(0.4),
      tertiaryContainer: on(0.26),
      onTertiaryContainer: fg,
    });
  }
  return q;
}

const CORNERS = { round: 32, soft: 16, square: 0 } as const;

export interface FrameInput {
  title: string;
  note: string;
  icon: string;
  look: CardLook;
  slim?: boolean; // one low line: the section draws the heading beside its own content
  sections: ((ctx: Ctx, box: Box) => Drawn)[];
}

const SECTION_GAP = 22;

function heading(ctx: Ctx, f: FrameInput, pad: number, w: number): Drawn {
  const { p, i } = ctx;
  const style = f.look.heading ?? "badge";
  const center = f.look.align === "center";
  const b: string[] = [];
  let y = pad;
  const title = f.title.trim();
  if (title && style === "badge") {
    const text = wrap(title, 24, w - 54, 600);
    const x = center ? pad + (w - 54 - Math.max(...text.map((l) => textWidth(l, 24, 600)))) / 2 : pad;
    b.push(`<path class="pop" d="${shape(f.look.shape ?? "cookie", x + 20, y + 18, 20)}" fill="${p.primaryContainer}"/>`);
    b.push(pop(icon(i, f.icon, x + 9, y + 7, 22, p.onPrimaryContainer), 0.05));
    b.push(rows(text, x + 54, y + 26, 30, 24, p.onSurface, { weight: 600, cls: "up", delay: 0 }));
    y += 58 + (text.length - 1) * 30;
  } else if (title && style !== "none") {
    const size = style === "large" ? 36 : 24;
    const lines = wrap(title, size, w, 700);
    lines.forEach((line, n) => b.push(txt(center ? pad + w / 2 : pad, y + size * 0.86 + n * size * 1.15, line, size, p.onSurface, { weight: style === "large" ? 700 : 650, cls: "up", delay: 0, anchor: center ? "middle" : "start" })));
    y += lines.length * size * 1.15 + 16;
  }
  if (f.note.trim()) {
    const lines = wrap(f.note, 15, w, 400);
    lines.forEach((line, n) => b.push(txt(center ? pad + w / 2 : pad, y + 13 + n * 21, line, 15, p.onSurfaceVariant, { cls: "up", delay: 0.1 + n * 0.05, anchor: center ? "middle" : "start" })));
    y += lines.length * 21 + 12;
  }
  return { body: b.join(""), h: y };
}

// Lays a card out once and hands back its height, so two halves in a row can be painted equally tall.
export function frame(base: Ctx, f: FrameInput, uid: string) {
  const { look } = f;
  const width = look.width === "half" ? HALF : W;
  const surface: CardSurface = look.surface ?? "low";
  const pad = surface === "none" ? 2 : look.width === "half" ? 24 : 28;
  const w = width - pad * 2;
  const ctx: Ctx = { ...base, p: lookPalette(base.p, look) };
  const { p } = ctx;
  const edge = f.slim && surface !== "none" ? 20 : pad;
  const head = f.slim ? { body: "", h: edge } : heading(ctx, f, pad, w);
  const b = [piece(0, 0, width, head.h, head.body)];
  const hot: Hot[] = [];
  let css = "";
  let y = head.h;
  f.sections.forEach((section, n) => {
    if (n) y += SECTION_GAP;
    const d = shifted(section(ctx, { w, uid: `${uid}-${n}`, ...(f.slim && !n ? { head: { title: f.title, icon: f.icon, look } } : {}) }), pad, y);
    b.push(d.body);
    hot.push(...(d.hot ?? []));
    css += d.css ?? "";
    y += d.h;
  });
  const own = Math.ceil(y + edge);
  const body = (h: number) => {
    const r = CORNERS[look.corner ?? "round"];
    const back =
      surface === "none" ? ""
      : surface === "outline" ? `<rect x="1" y="1" width="${width - 2}" height="${h - 2}" rx="${r}" fill="${p.surfaceContainerLow}" stroke="${p.outlineVariant}" stroke-width="2"/>`
      : `<rect width="${width}" height="${h}" rx="${r}" fill="${p.surfaceContainerLow}"/>`;
    return back + b.join("");
  };
  return {
    width,
    height: own,
    hot,
    css,
    body,
    paint: (h = own) => svg(width, h, plainPieces(body(h)), f.title || "card", base.c.motion, css),
  };
}

export type Framed = ReturnType<typeof frame>;

// An empty section keeps its place with a dashed outline.
export const blank = ({ p }: Ctx, { w }: Box): Drawn => ({
  body: `<rect x="1" y="1" width="${w - 2}" height="56" rx="18" fill="none" stroke="${p.outlineVariant}" stroke-width="1.5" stroke-dasharray="4 4"/>`,
  h: 58,
});

// The small heading a further section wears.
export function withLabel(title: string, inner: (ctx: Ctx, box: Box) => Drawn) {
  if (!title.trim()) return inner;
  return (ctx: Ctx, box: Box): Drawn => {
    const d = inner(ctx, box);
    const text = wrap(title, 18, box.w, 650);
    const top = 34 + (text.length - 1) * 24;
    const own = shifted(d, 0, top);
    return { ...own, body: piece(0, 0, box.w, top - 8, rows(text, 0, 18, 24, 18, ctx.p.onSurface, { weight: 650, cls: "up", delay: 0.1 })) + own.body, h: d.h + top };
  };
}

// Rich text: **bold**, *italic*, `code` and [links](url), wrapped by measured width.
interface Word {
  t: string;
  style: "" | "b" | "i" | "code" | "link";
  space: boolean; // whether a space comes before it
  url?: string;
}

const ADDRESS = /^(https?:\/\/[^\s<>]*[^\s<>.,;:!?)\]'"])(.*)$/;

function words(s: string): Word[] {
  const out: Word[] = [];
  const parts = s.replace(/!\[([^\]]*)\]\([^)]*\)/g, "$1").split(/(\*\*[^*]+\*\*|`[^`]+`|\[[^\]]+\]\([^)]*\)|\*[^*\s][^*]*\*)/);
  let space = false;
  for (const part of parts) {
    if (!part) continue;
    let text = part;
    let style: Word["style"] = "";
    let url: string | undefined;
    if (/^\*\*.+\*\*$/.test(part)) (text = part.slice(2, -2)), (style = "b");
    else if (/^`.+`$/.test(part)) (text = part.slice(1, -1)), (style = "code");
    else if (/^\[.+\]\(.*\)$/.test(part)) {
      const m = /^\[(.+)\]\((.*)\)$/.exec(part)!;
      text = m[1];
      url = m[2].trim().split(/\s+/)[0] || undefined;
      style = "link";
    }
    else if (/^\*.+\*$/.test(part)) (text = part.slice(1, -1)), (style = "i");
    for (const bit of text.split(/(\s+)/)) {
      if (!bit) continue;
      if (/^\s+$/.test(bit)) space = true;
      else {
        // An address written out is a link as it stands.
        const bare = !style && ADDRESS.exec(bit);
        if (bare) {
          out.push({ t: bare[1].replace(/^https?:\/\/(www\.)?/, ""), style: "link", space, url: bare[1] });
          if (bare[2]) out.push({ t: bare[2], style, space: false });
        } else out.push({ t: bit, style, space, url });
        space = false;
      }
    }
  }
  return out;
}

// The same text with the marks taken off, for places that draw a single plain label.
export const plainText = (s: string) => words(s).map((x, n) => (n && x.space ? " " : "") + x.t).join("");

const wordWidth = (x: Word, size: number, weight: number) => (x.style === "code" ? monoWidth(x.t, size * 0.92) : textWidth(x.t, size, x.style === "b" || x.style === "link" ? 700 : weight));

export function richLines(s: string, size: number, width: number, weight = 400): Word[][] {
  const lines: Word[][] = [];
  let cur: Word[] = [];
  let used = 0;
  const gap = textWidth(" ", size, weight);
  // A word wider than the line goes on in the next one.
  const bits = words(s).flatMap((x) => split(x.t, width, (t) => wordWidth({ ...x, t }, size, weight)).map((t, n) => (n ? { ...x, t, space: false } : { ...x, t })));
  for (const x of bits) {
    const add = wordWidth(x, size, weight) + (cur.length && x.space ? gap : 0);
    if (cur.length && used + add > width) {
      lines.push(cur);
      cur = [];
      used = 0;
    }
    used += cur.length ? add : wordWidth(x, size, weight);
    cur.push(x);
  }
  if (cur.length) lines.push(cur);
  return lines;
}

// Where the links of a text set by rich() end up, one area per line.
export function richHots(lines: Word[][], x: number, y: number, size: number, lh: number, o: { weight?: number; anchor?: "start" | "middle" } = {}): Hot[] {
  const out: Hot[] = [];
  const weight = o.weight ?? 400;
  const gap = textWidth(" ", size, weight);
  lines.forEach((line, n) => {
    const total = line.reduce((a, word, k) => a + wordWidth(word, size, weight) + (k && word.space ? gap : 0), 0);
    let at = o.anchor === "middle" ? x - total / 2 : x;
    let last: Hot | null = null;
    line.forEach((word, k) => {
      if (k && word.space) at += gap;
      const w = wordWidth(word, size, weight);
      if (!word.url) last = null;
      else if (last && last.url === word.url) {
        last.w = at + w - last.x;
        last.alt += ` ${word.t}`;
      } else {
        last = { x: at, y: y + n * lh - size, w, h: lh, url: word.url, alt: word.t };
        out.push(last);
      }
      at += w;
    });
  });
  return out;
}

// The first link in a text, for places where the whole item is the link.
export const firstLink = (...texts: (string | undefined)[]) => texts.flatMap((s) => (s ? words(s) : [])).find((x) => x.url)?.url;

export function rich(lines: Word[][], x: number, y: number, size: number, lh: number, fill: string, p: Palette, o: { weight?: number; anchor?: "start" | "middle" } = {}) {
  return lines
    .map((line, n) => {
      const spans = line
        .map((word, k) => {
          const gap = k && word.space ? " " : "";
          const text = esc(word.t);
          if (word.style === "b") return `${gap}<tspan font-weight="700" style="font-weight:700">${text}</tspan>`;
          if (word.style === "i") return `${gap}<tspan style="font-style:italic">${text}</tspan>`;
          if (word.style === "link") return `${gap}<tspan fill="${p.primary}" style="font-weight:700">${text}</tspan>`;
          if (word.style === "code") return `${gap}<tspan fill="${p.primary}" style="font-family:${MONO};font-variation-settings:normal;font-size:${(size * 0.92).toFixed(1)}px">${text}</tspan>`;
          return gap + text;
        })
        .join("");
      return `<text xml:space="preserve" x="${x.toFixed(1)}" y="${(y + n * lh).toFixed(1)}" fill="${fill}" text-anchor="${o.anchor ?? "start"}" style="font-size:${size}px;font-weight:${o.weight ?? 400}">${spans}</text>`;
    })
    .join("");
}
