import { buttonUrl, CARD_SHAPES, LANG_ICONS, SITE_URL, statHeight, statTile, type Ctx } from "./blocks";
import { copyUrl, piece, type Hot } from "./cut";
import { blank, firstLink, plainText, rich, richHots, richLines, shifted, type Box, type Drawn } from "./frame";
import { chip, icon, lines as rows, mix, monoWidth, monoWrap, pop, radii, radiiPath, shape, textWidth, turning, txt, wrap } from "./kit";
import { tileIcon, tileUrl, tileValue } from "./tiles";
import type { BadgesData, CommandGroup, CommandsData, ContributingData, CtaData, LanguagesData, LicenseData, LinksData, ListData, Palette, ProgressData, ShortcutsData, TableData, TextCardData, TilesData, TreeData } from "./types";

// The inside of each card type. Every function draws at 0,0 into a box of a given width, so the same
// section works full width, half width, or stacked under another one.

const up = (delay: number, body: string) => `<g class="up" style="animation-delay:${delay.toFixed(2)}s">${body}</g>`;
const rect = (x: number, y: number, w: number, h: number, r: number, fill: string, extra = "") => `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${w.toFixed(1)}" height="${h.toFixed(1)}" rx="${r}" fill="${fill}"${extra}/>`;
// The small capitals over a group, and how much taller than one line they are.
function eyebrow(p: Palette, x: number, y: number, s: string, w: number) {
  const text = wrap(s.trim().toUpperCase(), 12, w * 0.85, 600);
  return { more: (text.length - 1) * 16, body: piece(x, y - 12, w, text.length * 16 + 4, rows(text, x, y, 16, 12, p.onSurfaceVariant, { weight: 600, cls: "fade", delay: 0.12, extra: ' letter-spacing="1.4"' })) };
}

// Pieces of known width set in rows, left or centered. One with an address is a link.
interface Bit {
  w: number;
  h?: number; // when it is taller than the row usually is
  draw: (x: number, y: number) => string;
  url?: string;
  alt?: string;
}

const chipBox = ({ i, p }: Ctx, label: string, o: Parameters<typeof chip>[5]) => {
  const [, w, h] = chip(i, p, 0, 0, label, o);
  return { w, h };
};

// Rows that hold links are kept this far apart, so each row can be a picture of its own.
const LINK_ROW = 56;

function flow(items: Bit[], width: number, h: number, gap: number, center = false): Drawn {
  const least = items.some((x) => x.url) ? LINK_ROW : 0;
  const set: Bit[][] = [[]];
  let used = 0;
  for (const it of items) {
    if (used && used + it.w > width) {
      set.push([]);
      used = 0;
    }
    set[set.length - 1].push(it);
    used += it.w + gap;
  }
  const out: string[] = [];
  const hot: Hot[] = [];
  let y = 0;
  let end = 0;
  for (const row of set) {
    const total = row.reduce((a, x) => a + x.w + gap, -gap);
    const tall = Math.max(h, ...row.map((x) => x.h ?? h));
    let x = center ? (width - total) / 2 : 0;
    for (const it of row) {
      const own = it.h ?? h;
      const top = y + (tall - own) / 2;
      out.push(piece(x, top, it.w, own, it.draw(x, top)));
      if (it.url) hot.push({ x, y: top, w: it.w, h: own, url: it.url, alt: it.alt ?? "" });
      x += it.w + gap;
    }
    end = y + tall;
    y += Math.max(tall + gap, least);
  }
  return { body: out.join(""), h: items.length ? end : 0, hot };
}

// Stats
export function tilesSection(ctx: Ctx, s: TilesData, { w }: Box): Drawn {
  const { d, p, i } = ctx;
  const info = d.repo;
  const tiles = s.tiles.map((t) => (t.kind === "release" && !info?.release ? { ...t, label: s.noRelease } : t));
  const gap = 12;
  const most = Math.max(1, Math.floor((w + gap) / (s.layout === "big" ? 170 : 162)));
  const cols = Math.max(1, Math.min(s.columns || 4, most, tiles.length));
  const tw = (w - gap * (cols - 1)) / cols;
  const b: string[] = [];
  const hot: Hot[] = [];
  const link = (t: (typeof tiles)[number]) => tileUrl(t, ctx.c, d);
  const area = (t: (typeof tiles)[number], x: number, ty: number, h: number, body: string) => {
    b.push(piece(x, ty, tw, h, body));
    const url = link(t);
    if (url) hot.push({ x, y: ty, w: tw, h, url, alt: `${t.label}: ${tileValue(t, d)}` });
  };
  let y = 0;
  if (tiles.length && s.layout === "strip") {
    const items = tiles.map((t, n) => {
      const value = tileValue(t, d);
      const values = wrap(value, 18, w - 120, 700);
      const vw = Math.max(...values.map((v) => textWidth(v, 18, 700)));
      const label = wrap(t.label, 14, Math.max(60, w - 70 - vw), 500);
      const all = 70 + vw + Math.max(...label.map((v) => textWidth(v, 14, 500)));
      const h = Math.max(44 + (values.length - 1) * 22, 44 + (label.length - 1) * 18);
      return {
        url: link(t),
        alt: `${t.label}: ${value}`,
        w: all,
        h,
        draw: (x: number, iy: number) => pop(rect(x, iy, all, h, 22, p.surfaceContainerHigh) + icon(i, tileIcon(t), x + 16, iy + 12, 20, p.primary) + rows(values, x + 44, iy + 28, 22, 18, p.onSurface, { weight: 700 }) + rows(label, x + 52 + vw, iy + 27, 18, 14, p.onSurfaceVariant, { weight: 500 }), 0.1 + n * 0.06),
      };
    });
    const f = flow(items, w, 44, 8);
    b.push(f.body);
    hot.push(...f.hot!);
    y = f.h;
  } else if (tiles.length && s.layout === "big") {
    for (let r = 0; r < tiles.length; r += cols) {
      const row = tiles.slice(r, r + cols).map((t) => {
        const value = tileValue(t, d);
        const size = Math.max(20, Math.min(50, (tw - 8) / Math.max(1, textWidth(value, 1, 700))));
        return { t, size, values: wrap(value, size, tw - 8, 700), label: wrap(t.label, 15, tw - 8, 500) };
      });
      const extra = (x: (typeof row)[number]) => (x.values.length - 1) * x.size * 1.1;
      const h = Math.max(...row.map((x) => 86 + extra(x) + (x.label.length - 1) * 19));
      row.forEach((x, k) => {
        const cx = k * (tw + gap) + tw / 2;
        area(x.t, k * (tw + gap), y, h, up(0.1 + (r + k) * 0.08, rows(x.values, cx, y + 48, x.size * 1.1, x.size, p.primary, { weight: 700, anchor: "middle" }) + rows(x.label, cx, y + 78 + extra(x), 19, 15, p.onSurfaceVariant, { weight: 500, anchor: "middle" })));
      });
      y += h + 26;
    }
    y -= 26;
  } else if (tiles.length) {
    for (let r = 0; r < tiles.length; r += cols) {
      const row = tiles.slice(r, r + cols);
      const h = Math.max(...row.map((t) => statHeight(t, d, tw)));
      row.forEach((t, k) => area(t, k * (tw + gap), y, h, statTile(ctx, t, r + k, k * (tw + gap), y, tw, h)));
      y += h + 10;
    }
    y -= 10;
  }
  const chips: Bit[] = [];
  if (s.showBuild && info?.ci) {
    const ci = info.ci.state;
    const [bg, fg, ic, label] =
      ci === "passing" ? [p.tertiaryContainer, p.onTertiaryContainer, "check_circle", s.passing] : ci === "failing" ? [p.errorContainer, p.onErrorContainer, "cancel", s.failing] : [p.secondaryContainer, p.onSecondaryContainer, "sync", s.running];
    const text = wrap(label, 15, w - 60, 600);
    const cw = 60 + Math.max(...text.map((l) => textWidth(l, 15, 600)));
    const h = 36 + (text.length - 1) * 20;
    chips.push({ w: cw, h, url: info.url ? `${info.url}/actions` : undefined, alt: label, draw: (x, cy) => pop(rect(x, cy, cw, h, 18, bg) + icon(i, ic, x + 14, cy + 9, 18, fg) + rows(text, x + 40, cy + 23, 20, 15, fg, { weight: 600 }), 0.4) });
  }
  const plain = (label: string, n: number, o: Parameters<typeof chip>[5]) => ({ ...chipBox(ctx, label, (o = { ...o, max: w })), draw: (x: number, cy: number) => chip(i, p, x, cy, label, { ...o, delay: 0.44 + n * 0.05 })[0] });
  if (s.showDate && info?.release?.date) chips.push(plain(info.release.date.slice(0, 10), 0, { icon: "schedule", style: "tonal" }));
  if (s.showTopics) (info?.topics ?? []).slice(0, 12).forEach((topic, n) => chips.push(plain(topic, n + 1, {})));
  if (chips.length) {
    if (y) y += 16;
    const f = flow(chips, w, 36, 8, s.layout === "big");
    const g = shifted(f, 0, y);
    b.push(g.body);
    hot.push(...g.hot!);
    y += f.h;
  }
  return y ? { body: b.join(""), h: y, hot } : blank(ctx, { w, uid: "" });
}

// List
export function listSection(ctx: Ctx, s: ListData, box: Box): Drawn {
  const { p, i } = ctx;
  const { w } = box;
  const layout = s.layout ?? "rows";
  const b: string[] = [];
  const hot: Hot[] = [];
  const link = (x: ListData["groups"][number]["items"][number]) => x.url?.trim() || firstLink(x.label, x.text);
  let y = 0;
  let n = 0;
  s.groups.forEach((group) => {
    const items = group.items.filter((x) => x.label.trim() || x.text?.trim());
    if (!items.length) return;
    if (y) y += 16;
    if (group.title.trim()) {
      const title = eyebrow(p, 0, y + 12, plainText(group.title), w);
      b.push(title.body);
      y += 26 + title.more;
    }
    if (layout === "chips") {
      const f = shifted(flow(items.map((x) => {
        const label = plainText(x.label);
        return { ...chipBox(ctx, label, { icon: x.icon, max: w }), url: link(x), alt: label, draw: (cx, cy) => chip(i, p, cx, cy, label, { icon: x.icon, delay: 0.1 + n++ * 0.04, style: "tonal", max: w })[0] };
      }), w, 36, 8), 0, y);
      b.push(f.body);
      hot.push(...f.hot!);
      y += f.h;
      return;
    }
    const cards = layout === "cards";
    const cols = cards ? (w < 500 ? 1 : items.length % 3 === 0 && items.length > 2 ? 3 : 2) : layout === "columns" && w >= 500 ? 2 : 1;
    const gap = cards ? 12 : items.some(link) ? 10 : 8;
    const cw = (w - gap * (cols - 1)) / cols;
    for (let r = 0; r < items.length; r += cols) {
      const row = items.slice(r, r + cols);
      // A card left over at the end takes the whole row.
      const rw = cols > 1 && row.length === 1 ? w : cw;
      const laid = row.map((x) => {
        const url = link(x);
        const side = url && !cards ? 32 : 0;
        const label = richLines(x.label, cards ? 18 : 17, cards ? rw - 92 : rw - 70 - side, cards ? 650 : 500);
        const text = x.text?.trim() ? richLines(x.text, 14.5, cards ? rw - 40 : rw - 70 - side) : [];
        const lh = cards ? 22 : 22;
        // In a card the heading stands beside the icon and the text runs below both.
        const top = Math.max(44, label.length * lh);
        const h = cards ? 18 + top + (text.length ? 10 + text.length * 20 : 0) + 18 : Math.max(46, label.length * lh + (text.length ? text.length * 20 + 2 : 0) + 24);
        return { x, url, label, text, lh, top, h };
      });
      const h = Math.max(...laid.map((q) => q.h));
      laid.forEach((q, c) => {
        const x = c * (cw + gap);
        const at = n++;
        const g: string[] = [];
        const done = layout === "checks" && q.x.done;
        if (cards) {
          const mid = y + 18 + q.top / 2;
          g.push(rect(x, y, rw, h, 24, p.surfaceContainerHigh));
          g.push(pop(`<path d="${shape(CARD_SHAPES[at % CARD_SHAPES.length], x + 40, mid, 22)}" fill="${p.primaryContainer}"/>` + icon(i, q.x.icon || "star", x + 29, mid - 11, 22, p.onPrimaryContainer), 0.2 + at * 0.05));
          g.push(rich(q.label, x + 74, mid - (q.label.length * q.lh) / 2 + 17, 18, q.lh, p.onSurface, p, { weight: 650 }));
          if (q.text.length) g.push(rich(q.text, x + 20, y + 18 + q.top + 24, 14.5, 20, p.onSurfaceVariant, p));
        } else {
          if (layout === "steps") {
            const last = r + c === items.length - 1;
            if (!last) g.push(`<line x1="${x + 20}" x2="${x + 20}" y1="${y + 40}" y2="${y + h + gap + 4}" stroke="${p.outlineVariant}" stroke-width="2" stroke-linecap="round"/>`);
            g.push(`<path d="${shape("cookie", x + 20, y + 23, 19)}" fill="${p.primaryContainer}"/>`, txt(x + 20, y + 29, String(r + c + 1), 16, p.onPrimaryContainer, { weight: 700, anchor: "middle" }));
          } else {
            g.push(rect(x, y, rw, h, 16, p.surfaceContainerHigh));
            const cy = y + 23;
            if (layout === "checks") {
              g.push(done ? `<circle cx="${x + 26}" cy="${cy}" r="12" fill="${p.primary}"/>` + icon(i, "check", x + 18, cy - 8, 16, p.onPrimary) : `<circle cx="${x + 26}" cy="${cy}" r="11" fill="none" stroke="${p.outline}" stroke-width="2"/>`);
            } else g.push(`<circle cx="${x + 26}" cy="${cy}" r="15" fill="${p.secondaryContainer}"/>`, icon(i, q.x.icon, x + 17, cy - 9, 18, p.onSecondaryContainer));
          }
          g.push(rich(q.label, x + 54, y + 29, 17, q.lh, done ? p.onSurfaceVariant : p.onSurface, p, { weight: 500 }));
          if (q.text.length) g.push(rich(q.text, x + 54, y + 28 + q.label.length * q.lh, 14.5, 20, p.onSurfaceVariant, p));
          if (q.url) g.push(icon(i, "arrow_outward", x + rw - 32, y + 14, 18, p.onSurfaceVariant));
        }
        b.push(piece(x, y, rw, h + gap, up(0.12 + at * 0.06, g.join(""))));
        if (q.url) hot.push({ x, y, w: rw, h, url: q.url, alt: plainText(q.x.label) });
      });
      y += h + gap;
    }
    y -= gap;
  });
  return y ? { body: b.join(""), h: y, hot } : blank(ctx, box);
}

// Commands
const isComment = (line: string) => /^\s*(#|\/\/)/.test(line);
export const SHELL = /^(bash|sh|zsh|fish|shell|console|terminal|powershell|pwsh|cmd|bat|)$/i;

// Code keeps its blank lines, just not the ones at either end.
export const trimBlank = (lines: string[]) => lines.join("\n").replace(/^(\s*\n)+|\s+$/g, "").split("\n").filter((l, _, all) => all.length > 1 || l.trim());

// The text to copy: without the "$" prompts people paste in.
export const commands = (lines: string[]) => lines.filter((l) => l.trim()).map((l) => l.replace(/^\s*\$\s+/, "")).join("\n");
export const codeText = (g: CommandGroup) => (SHELL.test(g.language.trim()) ? commands(g.lines) : trimBlank(g.lines).join("\n"));

const COPY = 34;

// A copy button. In a README it is a picture of its own that leads to the page which does the copying.
function copyButton({ p, i }: Ctx, x: number, y: number, text: string, label: string): { body: string; hot: Hot } {
  return {
    body: piece(x, y, COPY, COPY, rect(x, y, COPY, COPY, 12, p.secondaryContainer) + icon(i, "content_copy", x + 8, y + 8, 18, p.onSecondaryContainer)),
    hot: { x: x - 6, y: y - 6, w: COPY + 12, h: COPY + 12, url: copyUrl(SITE_URL, text), alt: label, copy: text },
  };
}

export function commandsSection(ctx: Ctx, s: CommandsData, box: Box): Drawn {
  const { p } = ctx;
  const { w } = box;
  const groups = s.groups.map((g) => ({ ...g, copy: codeText(g), lines: (SHELL.test(g.language.trim()) ? g.lines.filter((l) => l.trim()) : trimBlank(g.lines)).slice(0, 24) })).filter((g) => g.lines.length);
  if (!groups.length) return blank(ctx, box);
  const button = (s.copy ?? "button") === "button";
  const size = w < 500 ? 13.5 : 15;
  const lh = 28;
  const b: string[] = [];
  const hot: Hot[] = [];
  let y = 0;
  if (s.caption.trim()) {
    const cap = richLines(s.caption, 15, w);
    b.push(piece(0, 0, w, cap.length * 21, rich(cap, 0, 13, 15, 21, p.onSurfaceVariant, p)));
    hot.push(...richHots(cap, 0, 13, 15, 21));
    y += cap.length * 21 + 12;
  }
  const label = (title: string) => (ctx.c.i18n?.default === "ru" || /[\u0400-\u04ff]/.test(title) ? "Скопировать" : "Copy") + (title.trim() ? `: ${title.trim()}` : "");
  // Only a shell gets a prompt; other languages are shown as they are written.
  // One that does not fit goes on in the line below, set in a little. Each entry draws one line.
  const line = (raw: string, lang: string, first: number, space = first) => {
    const shell = SHELL.test(lang.trim());
    const note = isComment(raw);
    const lead = shell && !note ? monoWidth("$ ", size) : 0;
    const text = shell ? raw.replace(/^\s*\$\s+/, "") : raw.replace(/\t/g, "  ");
    const pad = shell ? 0 : Math.min(space * 0.5, monoWidth(/^\s*/.exec(text)![0], size));
    const more = lead || monoWidth("  ", size);
    return monoWrap(text.trimStart(), size, first - lead - pad, space - more - pad).map((part, k) => (x: number, ly: number) => {
      const at = x + pad + (k ? more : lead);
      return piece(x, ly - 18, at - x + monoWidth(part, size) + 12, 26, (lead && !k ? txt(x, ly, "$", size, p.primary, { weight: 600, mono: true }) : "") + txt(at, ly, part, size, note ? p.onSurfaceVariant : p.onSurface, { mono: true }));
    });
  };
  if (s.layout === "terminal") {
    const all = groups.flatMap((g, gi) => [...(gi ? [null] : []), ...(g.label.trim() ? line(`# ${g.label.trim()}`, "bash", w - 44) : []), ...g.lines.flatMap((raw) => line(raw, g.language, w - 44))]);
    const bar = 46;
    const h = bar + 12 + all.reduce((a, r) => a + (r ? lh : 14), 0) + 14;
    const g = [rect(0, y, w, h, 22, p.surfaceContainerHighest), `<path d="M0 ${y + bar}V${y + 22}a22 22 0 0 1 22 -22H${w - 22}a22 22 0 0 1 22 22V${y + bar}Z" fill="${p.surfaceContainer}"/>`];
    [p.primary, p.tertiary, p.secondary].forEach((c, n) => g.push(`<circle cx="${26 + n * 20}" cy="${y + bar / 2}" r="6" fill="${c}"/>`));
    let ly = y + bar + 30;
    for (const r of all) {
      if (r) g.push(r(22, ly));
      ly += r ? lh : 14;
    }
    if (button) {
      const copy = copyButton(ctx, w - COPY - 8, y + 6, groups.map((x) => x.copy).join("\n"), label(""));
      g.push(copy.body);
      hot.push(copy.hot);
    }
    b.push(up(0.18, g.join("")));
    return { body: b.join(""), h: y + h, hot };
  }
  const steps = s.layout === "steps";
  const inset = steps ? 54 : 0;
  groups.forEach((g, gi) => {
    if (gi) y += steps ? 18 : 22;
    const top = y;
    const part: string[] = [];
    if (g.label.trim()) {
      if (steps) {
        const text = wrap(g.label, 18, w - inset, 650);
        part.push(piece(inset, y, w - inset, 10 + text.length * 24, rows(text, inset, y + 25, 24, 18, p.onSurface, { weight: 650 })));
        y += 16 + text.length * 24;
      } else {
        const title = eyebrow(p, 0, y + 12, g.label, w);
        part.push(title.body);
        y += 24 + title.more;
      }
    }
    if (g.caption?.trim()) {
      const cap = richLines(g.caption, 14, w - inset);
      part.push(piece(inset, y, w - inset, cap.length * 19, rich(cap, inset, y + 10, 14, 19, p.onSurfaceVariant, p)));
      hot.push(...richHots(cap, inset, y + 10, 14, 19));
      y += cap.length * 19 + 10;
    }
    const tag = g.language.trim();
    const tagW = tag ? textWidth(tag, 12, 600) + 20 : 0;
    const right = w - 12 - (button ? COPY + 8 : 0);
    // The first line ends before the buttons; the ones below it have the whole width.
    const code = g.lines.flatMap((raw, n) => line(raw, tag, n ? w - inset - 40 : right - tagW - inset - 32, w - inset - 40));
    const h = code.length * lh + 30;
    part.push(rect(inset, y, w - inset, h, 22, p.surfaceContainerHighest));
    if (tag) part.push(piece(right - tagW, y + 12, tagW, 34, rect(right - tagW, y + 16, tagW, 26, 9, p.surfaceContainer) + txt(right - tagW / 2, y + 33, tag, 12, p.onSurfaceVariant, { weight: 600, anchor: "middle" })));
    if (button) {
      const copy = copyButton(ctx, w - 12 - COPY, y + 12, g.copy, label(g.label));
      part.push(copy.body);
      hot.push(copy.hot);
    }
    code.forEach((draw, n) => part.push(draw(inset + 20, y + 33 + n * lh)));
    y += h;
    if (steps) {
      if (gi < groups.length - 1) part.unshift(`<line x1="20" x2="20" y1="${top + 44}" y2="${y + 14}" stroke="${p.outlineVariant}" stroke-width="2" stroke-linecap="round"/>`);
      part.push(piece(0, top, 40, 40, `<path d="${shape("cookie", 20, top + 19, 19)}" fill="${p.primaryContainer}"/>` + txt(20, top + 25, String(gi + 1), 16, p.onPrimaryContainer, { weight: 700, anchor: "middle" })));
    }
    b.push(up(0.16 + gi * 0.08, part.join("")));
  });
  return { body: b.join(""), h: y, hot };
}

// Shortcuts
// A key cap, set a little taller at the bottom like a physical key.
function cap(x: number, y: number, label: string, p: Palette) {
  const size = 13;
  const w = Math.max(30, textWidth(label, size, 600) + 20);
  const body =
    `<rect x="${x}" y="${y + 2}" width="${w.toFixed(1)}" height="30" rx="9" fill="${p.outlineVariant}"/>` +
    `<rect x="${x}" y="${y}" width="${w.toFixed(1)}" height="29" rx="9" fill="${p.surfaceContainerHighest}" stroke="${p.outlineVariant}"/>` +
    txt(x + w / 2, y + 19, label, size, p.onSurface, { weight: 600, anchor: "middle" });
  return [body, w] as const;
}

export function shortcutsSection(ctx: Ctx, s: ShortcutsData, box: Box): Drawn {
  const { p } = ctx;
  const { w } = box;
  const items = s.items.filter((x) => x.keys.trim()).slice(0, 24);
  if (!items.length) return blank(ctx, box);
  const parts = items.map((it) => it.keys.split("+").map((k) => k.trim()).filter(Boolean));
  const capsWidth = (keys: string[]) => keys.reduce((a, k) => a + Math.max(30, textWidth(k, 13, 600) + 20), 0) + Math.max(0, keys.length - 1) * 18;
  const cols = w >= 500 && s.layout !== "rows" && items.length > 3 && parts.every((k) => capsWidth(k) <= 170) ? 2 : 1;
  const cw = (w - (cols - 1) * 12) / cols;
  const wide = (n: number) => (cols > 1 && n === items.length - 1 && n % cols === 0 ? w : cw);
  // Words that find too little room beside the keys go below them.
  const laid = items.map((it, n) => {
    const rw = wide(n);
    const beside = rw - capsWidth(parts[n]) - 42;
    const under = beside < 110;
    const text = wrap(it.label, 16, under ? rw - 28 : beside, 500);
    return { under, text, h: (under ? 48 + text.length * 21 : 44 + (text.length - 1) * 21) };
  });
  let y = 0;
  let tall = 0;
  const b = items.map((it, n) => {
    const x = (n % cols) * (cw + 12);
    if (n % cols === 0) {
      y += n ? tall + 8 : 0;
      tall = Math.max(...laid.slice(n, n + cols).map((q) => q.h));
    }
    const g = [rect(x, y, wide(n), tall, 16, p.surfaceContainerHigh)];
    let kx = x + 14;
    parts[n].forEach((k, ki) => {
      if (ki) {
        g.push(txt(kx + 9, y + 28, "+", 15, p.onSurfaceVariant, { weight: 600, anchor: "middle" }));
        kx += 18;
      }
      const [body, kw] = cap(kx, y + 7, k, p);
      g.push(body);
      kx += kw;
    });
    const q = laid[n];
    g.push(rows(q.text, q.under ? x + 14 : kx + 14, q.under ? y + 59 : y + 28, 21, 16, p.onSurface, { weight: 500 }));
    return up(0.12 + n * 0.05, g.join(""));
  });
  return { body: b.join(""), h: y + tall };
}

// File tree: plain text in, themed tree out. Accepts `tree` output or simple indentation, with optional notes after # or a dash.
export interface TreeNode {
  depth: number;
  name: string;
  dir: boolean;
  note: string;
}

export function parseTree(text: string): TreeNode[] {
  const rows: { prefix: number; name: string; note: string }[] = [];
  for (const raw of text.replace(/\t/g, "    ").split(/\r?\n/)) {
    if (!raw.trim()) continue;
    const m = /^([│├└─┬┼|`\\+\-\s]*?)([^│├└─|`\s].*)$/.exec(raw);
    if (!m) continue;
    let body = m[2].trim();
    let note = "";
    const split = /^(.*?)\s+(?:#|\/\/|\u2014|\u2013|<-|←|->|=>)\s*(.*)$/.exec(body) ?? /^(\S+?):\s+(.*)$/.exec(body);
    if (split) {
      body = split[1].trim();
      note = split[2].trim();
    }
    rows.push({ prefix: m[1].length, name: body, note });
  }
  const unit = Math.min(...rows.map((r) => r.prefix).filter((n) => n > 0), 99);
  const out: TreeNode[] = rows.map((r) => ({ depth: unit === 99 ? 0 : Math.round(r.prefix / unit), name: r.name, dir: r.name.endsWith("/"), note: r.note }));
  out.forEach((n, k) => {
    if (out[k + 1] && out[k + 1].depth > n.depth) n.dir = true;
    n.name = n.name.replace(/\/+$/, "");
  });
  return out;
}

const FILE_ICONS: [RegExp, string][] = [
  [/\.(json|ya?ml|toml|ini)$|^\.?(env|gitignore)/i, "data_object"],
  [/\.(md|txt|rst)$|^(license|readme)/i, "article"],
  [/\.(png|jpe?g|gif|svg|webp|ico)$/i, "image"],
  [/\.(sh|bash|fish|zsh|bat|ps1)$/i, "terminal"],
  [/\.(lock)$|^dockerfile$|^makefile$/i, "settings"],
  [/\.(ts|tsx|js|jsx|mjs|py|rs|go|java|kt|swift|c|cc|cpp|h|cs|php|rb|lua|vue|svelte|css|html|scss)$/i, "code"],
];

export const TREE_ICONS = ["folder", "folder_open", "description", ...FILE_ICONS.map(([, n]) => n)];

const TREE_ROWS = 40;

export function treeSection(ctx: Ctx, a: TreeData, box: Box): Drawn {
  const { p, i } = ctx;
  const { w } = box;
  const all = parseTree(a.tree);
  if (!all.length) return blank(ctx, box);
  const nodes = all.slice(0, TREE_ROWS);
  const more = all.length - nodes.length;
  const row = 36;
  const indent = w < 500 ? 20 : 28;
  const left = 18;
  const top = 12;
  const b: string[] = [];
  // Notes line up past the longest name, within reach of the right edge.
  const reach = Math.max(...nodes.map((n) => left + n.depth * indent + 34 + monoWidth(n.name, 15)));
  const noteX = Math.min(reach + 26, w - Math.min(228, w * 0.42));
  const laid = nodes.map((n) => {
    const x = left + n.depth * indent + 34;
    const name = monoWrap(n.name, 15, Math.max(60, (n.note ? noteX - 12 : w - 10) - x));
    const nx = Math.max(noteX, x + Math.max(...name.map((s) => monoWidth(s, 15))) + 16);
    const note = n.note ? wrap(n.note, 15, Math.max(60, w - 18 - nx), 400) : [];
    return { name, nx, note, h: row + (Math.max(name.length, note.length, 1) - 1) * 20 };
  });
  let bottom = top;
  const mids = laid.map((q) => {
    const mid = bottom + row / 2;
    bottom += q.h;
    return mid;
  });
  nodes.forEach((n, k) => {
    const ix = left + n.depth * indent;
    const mid = mids[k];
    if (n.depth > 0) {
      let parent = k - 1;
      while (parent >= 0 && nodes[parent].depth >= n.depth) parent--;
      if (parent >= 0) {
        const px = left + nodes[parent].depth * indent + 13;
        b.push(`<path d="M${px} ${mids[parent] + 15} V${mid - 9} Q${px} ${mid} ${px + 9} ${mid} H${ix - 2}" fill="none" stroke="${p.outlineVariant}" stroke-width="2" stroke-linecap="round" class="fade" style="animation-delay:${(0.1 + k * 0.04).toFixed(2)}s"/>`);
      }
    }
    const g: string[] = [];
    if (n.dir) {
      g.push(`<circle cx="${ix + 13}" cy="${mid}" r="14" fill="${p.secondaryContainer}"/>`);
      g.push(icon(i, nodes[k + 1] && nodes[k + 1].depth > n.depth ? "folder_open" : "folder", ix + 4, mid - 9, 18, p.onSecondaryContainer));
    } else g.push(icon(i, FILE_ICONS.find(([re]) => re.test(n.name))?.[1] ?? "description", ix + 4, mid - 9, 18, p.onSurfaceVariant));
    const q = laid[k];
    g.push(rows(q.name, ix + 34, mid + 5, 20, 15, n.dir ? p.primary : p.onSurface, { weight: n.dir ? 700 : 500, mono: true }));
    g.push(rows(q.note, q.nx, mid + 5, 20, 15, p.onSurfaceVariant));
    b.push(up(0.1 + k * 0.04, g.join("")));
  });
  if (more > 0) b.push(txt(left, bottom + 18, `+ ${more}`, 14, p.onSurfaceVariant, { weight: 600 }));
  const h = bottom - top + (more > 0 ? 32 : 0) + 24;
  return { body: rect(0, 0, w, h, 24, p.surfaceContainerHigh) + b.join(""), h };
}

// Languages
const share = (v: number, total: number) => `${((100 * v) / total).toFixed(1)}%`.replace(".0%", "%");

// Circles packed around the middle: each one takes the free place closest to the centre.
function pack(sizes: number[], gap: number, stretch: number) {
  const out: { x: number; y: number; r: number }[] = [];
  for (const r of sizes) {
    let best = { x: 0, y: 0, r };
    let near = Infinity;
    if (out.length) {
      for (const a of out) {
        for (let k = 0; k < 72; k++) {
          const turn = (k * Math.PI) / 36;
          const x = a.x + Math.cos(turn) * (a.r + r + gap);
          const y = a.y + Math.sin(turn) * (a.r + r + gap);
          const away = Math.hypot(x / stretch, y);
          if (away < near && out.every((o) => Math.hypot(o.x - x, o.y - y) >= o.r + r + gap - 0.5)) {
            near = away;
            best = { x, y, r };
          }
        }
      }
    }
    out.push(best);
  }
  return out;
}

export function languagesSection(ctx: Ctx, s: LanguagesData, box: Box): Drawn {
  const { d, p, i } = ctx;
  const { w } = box;
  const skip = new Set((s.skip ?? "").split(",").map((x) => x.trim().toLowerCase()).filter(Boolean));
  const langs = d.languages.filter(([n]) => n !== "Markdown" && n !== "Text" && !skip.has(n.toLowerCase())).slice(0, s.count || 8);
  if (!langs.length) return blank(ctx, box);
  const total = langs.reduce((a, [, v]) => a + v, 0) || 1;
  const surf = p.surfaceContainerLow;
  const colors = [p.primary, p.tertiary, p.secondary, mix(p.primary, surf, 0.45), mix(p.tertiary, surf, 0.45), mix(p.secondary, surf, 0.45), p.outline, p.outlineVariant];
  const inks = [p.onPrimary, p.onTertiary ?? p.onPrimary, p.onSecondary ?? p.onPrimary, p.onSurface, p.onSurface, p.onSurface, surf, p.onSurface];
  const color = (n: number) => colors[n % colors.length];
  const ink = (n: number) => inks[n % inks.length];
  const pct = (v: number) => share(v, total);
  const layout = s.layout ?? "bar";
  const mark = (name: string, n: number, x: number, y: number, size: number, fill: string) =>
    LANG_ICONS[name] ? icon(i, LANG_ICONS[name], x - size / 2, y - size / 2, size, fill) : `<circle cx="${x}" cy="${y}" r="${size * 0.3}" fill="${color(n)}"/>`;

  if (layout === "rows") {
    const top = langs[0][1];
    const label = Math.min(150, w * 0.32);
    const room = w - label - 34 - 64;
    let y = 0;
    const b = langs.map(([name, v], n) => {
      const text = wrap(name, 16, label, 600);
      const h = 36 + (text.length - 1) * 20;
      const mid = y + h / 2;
      const row = up(0.1 + n * 0.06, mark(name, n, 14, mid, 20, p.onSurfaceVariant) + rows(text, 34, mid + 6 - (text.length - 1) * 10, 20, 16, p.onSurface, { weight: 600 }) + rect(34 + label, mid - 7, room, 14, 7, p.surfaceContainerHighest) + `<g class="grow" style="animation-delay:${(0.25 + n * 0.06).toFixed(2)}s">${rect(34 + label, mid - 7, Math.max(14, (room * v) / top), 14, 7, color(n))}</g>` + txt(w, mid + 6, pct(v), 15, p.onSurfaceVariant, { weight: 600, anchor: "end" }));
      y += h + 8;
      return row;
    });
    return { body: b.join(""), h: y - 8 };
  }

  // The names in a column beside a round drawing. Returns their height and how to draw them around a middle line.
  const beside = (x: number) => {
    const names = langs.map(([name]) => wrap(name, 16, w - x - 80, 600));
    const tall = names.reduce((a, l) => a + 30 + (l.length - 1) * 20, 0);
    return {
      tall,
      draw: (cy: number) => {
        let y = cy - tall / 2;
        return langs
          .map(([, v], n) => {
            const at = y;
            y += 30 + (names[n].length - 1) * 20;
            return up(0.2 + n * 0.05, `<circle cx="${x}" cy="${at + 15}" r="6" fill="${color(n)}"/>` + rows(names[n], x + 16, at + 20, 20, 16, p.onSurface, { weight: 600 }) + txt(Math.min(w, x + 250), at + 20, pct(v), 15, p.onSurfaceVariant, { weight: 500, anchor: "end" }));
          })
          .join("");
      },
    };
  };

  if (layout === "donut") {
    const r = w < 500 ? 46 : 62;
    const cx = r + 16;
    const names = beside(cx + r + 40);
    const h = Math.max(r * 2 + 40, names.tall + 4);
    const cy = h / 2;
    const len = 2 * Math.PI * r;
    let at = 0;
    const arcs = langs.map(([, v], n) => {
      const part = (len * v) / total;
      const gap = langs.length > 1 ? Math.min(6, part * 0.4) : 0;
      const arc = `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${color(n)}" stroke-width="${w < 500 ? 20 : 26}" stroke-dasharray="${(part - gap).toFixed(2)} ${(len - part + gap).toFixed(2)}" stroke-dashoffset="${(-at).toFixed(2)}" transform="rotate(-90 ${cx} ${cy})"/>`;
      at += part;
      return arc;
    });
    return { body: pop(arcs.join(""), 0.15) + txt(cx, cy + 7, pct(langs[0][1]), w < 500 ? 16 : 20, p.onSurface, { weight: 700, anchor: "middle" }) + names.draw(cy), h };
  }

  if (layout === "rings") {
    // One ring per language, each a share of the largest.
    const shown = langs.slice(0, 5);
    const k = w < 500 ? 0.72 : 1;
    const cx = 90 * k + 2;
    const names = beside(cx + 90 * k + 26);
    const h = Math.max(180 * k + 4, names.tall + 4);
    const cy = h / 2;
    const b = shown.map(([, v], n) => {
      const r = (84 - n * 15) * k;
      const len = 2 * Math.PI * r;
      const part = Math.max(0.03, v / shown[0][1]) * len * 0.76;
      const ring = (stroke: string, long: number) => `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${stroke}" stroke-width="${10 * k}" stroke-linecap="round" stroke-dasharray="${long.toFixed(1)} ${(len * 2).toFixed(1)}" transform="rotate(-90 ${cx} ${cy})"/>`;
      return pop(ring(p.surfaceContainerHighest, len * 0.76) + ring(color(n), part), 0.12 + n * 0.08);
    });
    return { body: b.join("") + names.draw(cy), h };
  }

  if (layout === "tiles") {
    const cols = Math.min(langs.length, w < 500 ? 2 : langs.length === 4 ? 4 : 3);
    const gap = 12;
    const tw = (w - gap * (cols - 1)) / cols;
    const names = langs.map(([name]) => wrap(name, 16, tw - 36, 600));
    const b: string[] = [];
    let y = 0;
    for (let r = 0; r < langs.length; r += cols) {
      const h = 122 + (Math.max(...names.slice(r, r + cols).map((l) => l.length)) - 1) * 20;
      langs.slice(r, r + cols).forEach(([name, v], k) => {
        const n = r + k;
        const x = k * (tw + gap);
        b.push(up(0.1 + n * 0.06,
          rect(x, y, tw, h, 24, p.surfaceContainerHigh) +
            pop(`<path d="${shape(CARD_SHAPES[n % CARD_SHAPES.length], x + 40, y + 40, 22)}" fill="${p.primaryContainer}"/>` + mark(name, n, x + 40, y + 40, 22, p.onPrimaryContainer), 0.15 + n * 0.06) +
            txt(x + tw - 18, y + 47, pct(v), 22, p.onSurface, { weight: 700, anchor: "end" }) +
            rows(names[n], x + 18, y + 86, 20, 16, p.onSurfaceVariant, { weight: 600 }) +
            rect(x + 18, y + h - 18, tw - 36, 6, 3, p.surfaceContainerHighest) +
            `<g class="grow" style="animation-delay:${(0.3 + n * 0.06).toFixed(2)}s">${rect(x + 18, y + h - 18, Math.max(6, ((tw - 36) * v) / total), 6, 3, color(n))}</g>`));
      });
      y += h + gap;
    }
    return { body: b.join(""), h: y - gap };
  }

  if (layout === "bubbles") {
    // The area of a bubble is the share of its language.
    const most = Math.min(96, w * 0.2);
    const spots = pack(langs.map(([, v]) => Math.max(26, most * Math.sqrt(v / langs[0][1]))), 8, 2.2);
    const left = Math.min(...spots.map((q) => q.x - q.r));
    const right = Math.max(...spots.map((q) => q.x + q.r));
    const top = Math.min(...spots.map((q) => q.y - q.r));
    const low = Math.max(...spots.map((q) => q.y + q.r));
    const k = Math.min(1, w / (right - left));
    const legend: [string, number, number][] = [];
    const b = spots.map((q, n) => {
      const [name, v] = langs[n];
      const x = w / 2 + (q.x - (left + right) / 2) * k;
      const y = (q.y - top) * k;
      const r = q.r * k;
      const size = Math.min(18, (r * 1.6) / Math.max(1, textWidth(name, 1, 650)));
      const named = size >= 11;
      if (!named) legend.push([name, v, n]);
      return pop(`<g class="${n % 2 ? "spin" : "spin-r"}">${`<path d="${radiiPath(radii(n % 2 ? "cookie12" : "cookie"), x, y, r)}" fill="${color(n)}"/>`}</g>` + (named ? txt(x, y + (r > 40 ? 0 : 5), name, size, ink(n), { weight: 650, anchor: "middle" }) + (r > 40 ? txt(x, y + 20, pct(v), 14, ink(n), { weight: 500, anchor: "middle" }) : "") : LANG_ICONS[name] ? icon(i, LANG_ICONS[name], x - r * 0.42, y - r * 0.42, r * 0.84, ink(n)) : ""), 0.12 + n * 0.07);
    });
    const h = (low - top) * k;
    if (!legend.length) return { body: b.join(""), h };
    const f = names(legend, true);
    return { body: b.join("") + shifted(f, 0, h + 16).body, h: h + 16 + f.h };
  }

  if (layout === "columns") {
    const tall = 170;
    const gap = w < 500 ? 8 : 14;
    const cw = (w - gap * (langs.length - 1)) / langs.length;
    // Where a name would break inside a word, the names go into a legend below instead.
    const legend = langs.some(([name]) => name.split(/\s+/).some((word) => textWidth(word, 14, 600) > cw + gap - 4)) ? names(langs.map(([name, v], n) => [name, v, n])) : null;
    const text = langs.map(([name]) => (legend ? [] : wrap(name, 14, cw + gap - 4, 600)));
    const foot = legend ? legend.h + 6 : Math.max(...text.map((l) => l.length)) * 18;
    const b = langs.map(([name, v], n) => {
      const bh = Math.max(44, (tall * v) / langs[0][1]);
      const x = n * (cw + gap);
      const y = 24 + tall - bh;
      const size = Math.min(22, cw * 0.5);
      return pop(rect(x, y, cw, bh, Math.min(20, cw / 2.4), color(n)) + (LANG_ICONS[name] ? icon(i, LANG_ICONS[name], x + cw / 2 - size / 2, 24 + tall - size - 11, size, ink(n)) : "") + txt(x + cw / 2, y - 8, pct(v), Math.min(14, (cw + gap - 4) / Math.max(1, textWidth(pct(v), 1, 600))), p.onSurfaceVariant, { weight: 600, anchor: "middle" }) + rows(text[n], x + cw / 2, 24 + tall + 22, 18, 14, p.onSurface, { weight: 600, anchor: "middle" }), 0.12 + n * 0.06);
    });
    return { body: b.join("") + (legend ? shifted(legend, 0, 24 + tall + 16).body : ""), h: 24 + tall + 10 + foot };
  }

  if (layout === "dots") {
    // A hundred dots, handed out by share.
    const cols = w < 500 ? 20 : 25;
    const pitch = w / cols;
    const r = pitch * 0.34;
    const exact = langs.map(([, v]) => (100 * v) / total);
    const count = exact.map(Math.floor);
    exact.map((v, n) => ({ n, rest: v - count[n] })).sort((a, b) => b.rest - a.rest).slice(0, 100 - count.reduce((a, v) => a + v, 0)).forEach((x) => count[x.n]++);
    const owner = count.flatMap((c, n) => Array<number>(c).fill(n));
    const lines = Math.ceil(100 / cols);
    const grid = owner.map((n, k) => pop(`<circle cx="${((k % cols) * pitch + pitch / 2).toFixed(1)}" cy="${(Math.floor(k / cols) * pitch + pitch / 2).toFixed(1)}" r="${r.toFixed(1)}" fill="${color(n)}"/>`, 0.1 + k * 0.006));
    const f = names(langs.map(([name, v], n) => [name, v, n]));
    return { body: grid.join("") + shifted(f, 0, lines * pitch + 14).body, h: lines * pitch + 14 + f.h };
  }

  if (layout === "chips") {
    return flow(
      langs.map(([name, v], n) => {
        const text = wrap(name, 16, w - 130, 600);
        const nw = Math.max(...text.map((l) => textWidth(l, 16, 600)));
        const vw = textWidth(pct(v), 14, 600);
        const all = 48 + nw + vw + 38;
        const h = 44 + (text.length - 1) * 20;
        return { w: all, h, draw: (x: number, y: number) => pop(rect(x, y, all, h, 22, p.surfaceContainerHigh) + `<circle cx="${x + 22}" cy="${y + h / 2}" r="16" fill="${color(n)}"/>` + (LANG_ICONS[name] ? icon(i, LANG_ICONS[name], x + 13, y + h / 2 - 9, 18, ink(n)) : "") + rows(text, x + 48, y + 28, 20, 16, p.onSurface, { weight: 600 }) + rect(x + 58 + nw, y + h / 2 - 12, vw + 18, 24, 12, p.surfaceContainerHighest) + txt(x + 67 + nw, y + h / 2 + 5, pct(v), 14, p.onSurfaceVariant, { weight: 600 }), 0.1 + n * 0.05) };
      }),
      w, 44, 8,
    );
  }

  const gaps = 4 * (langs.length - 1);
  const widths = langs.map(([, v]) => Math.max(8, ((w - gaps) * v) / total));
  const k = (w - gaps) / (widths.reduce((a, v) => a + v, 0) || 1);
  let sx = 0;
  const segs = widths.map((sw, n) => {
    const r = rect(sx, 6, sw * k, 14, 7, color(n));
    sx += sw * k + 4;
    return r;
  });
  const legend = names(langs.map(([name, v], n) => [name, v, n]));
  return { body: `<g class="grow" style="animation-delay:.2s">${segs.join("")}</g>` + shifted(legend, 0, 34).body, h: 34 + legend.h };

  function names(list: [string, number, number][], center = false): Drawn {
    return flow(
      list.map(([name, v, n]) => {
        const text = wrap(`${name} ${pct(v)}`, 14, w - 26, 500);
        return { w: 25 + Math.max(...text.map((l) => textWidth(l, 14, 500))), h: 18 * text.length, draw: (x: number, y: number) => pop(`<circle cx="${(x + 5).toFixed(1)}" cy="${y + 9}" r="5" fill="${color(n)}"/>` + rows(text, x + 15, y + 14, 18, 14, p.onSurfaceVariant, { weight: 500 }), 0.4 + n * 0.06, "fade") };
      }),
      w, 18, 8, center,
    );
  }
}

// Highlights: an icon, a heading and a paragraph each.
export function infoSection(ctx: Ctx, s: ContributingData, box: Box): Drawn {
  const { p, i } = ctx;
  const { w } = box;
  const cards = s.cards.filter((x) => x.title.trim() || x.text.trim());
  if (!cards.length) return blank(ctx, box);
  const gap = 12;
  const rowsLayout = s.layout === "rows";
  const cols = rowsLayout || w < 500 ? 1 : Math.max(1, Math.min(s.columns || 2, cards.length, 3));
  const tw = (w - gap * (cols - 1)) / cols;
  const b: string[] = [];
  const hot: Hot[] = [];
  let y = 0;
  for (let r = 0; r < cards.length; r += cols) {
    const row = cards.slice(r, r + cols);
    // A card left over at the end takes the whole row.
    const rw = cols > 1 && row.length === 1 ? w : tw;
    const text = row.map((x) => richLines(x.text, 15, rowsLayout ? tw - 116 : rw - 44));
    const title = row.map((x) => wrap(x.title, 20, rw - 112, 650));
    // The heading stands beside the icon; every further line of it pushes the text down.
    const drop = title.map((l) => (l.length - 1) * 25);
    const h = Math.max(...text.map((t, k) => (rowsLayout ? Math.max(100, 52 + drop[k] + t.length * 21 + 20) : 76 + Math.max(0, drop[k] - 12) + Math.max(1, t.length) * 21 + 22)));
    row.forEach((card, c) => {
      const at = r + c;
      const lead = !rowsLayout && (Math.floor(r / cols) + c) % 2 === 0;
      const x = c * (tw + gap);
      const cy = rowsLayout ? y + h / 2 : y + 50;
      const g = [
        rect(x, y, rw, h, 26, lead ? p.primaryContainer : p.surfaceContainerHigh),
        pop(`${turning(CARD_SHAPES[at % CARD_SHAPES.length], x + 52, cy, 26, lead ? "spin" : "spin-r", lead ? p.primary : p.secondaryContainer)}`, 0.2 + at * 0.1),
        icon(i, card.icon || "star", x + 40, cy - 12, 24, lead ? p.onPrimary : p.onSecondaryContainer),
        rows(title[c], x + 92, rowsLayout ? y + (text[c].length ? 38 : h / 2 + 7 - drop[c] / 2) : y + 57 - Math.min(12, drop[c] / 2), 25, 20, lead ? p.onPrimaryContainer : p.onSurface, { weight: 650 }),
        rich(text[c], rowsLayout ? x + 92 : x + 22, rowsLayout ? y + 62 + drop[c] : y + 96 + Math.max(0, drop[c] - 12), 15, 21, lead ? p.onPrimaryContainer : p.onSurfaceVariant, lead ? { ...p, primary: p.onPrimaryContainer } : p),
      ];
      b.push(piece(x, y, rw, h, up(0.12 + at * 0.1, g.join(""))));
      const url = card.url?.trim() || firstLink(card.title, card.text);
      if (url) hot.push({ x, y, w: rw, h, url, alt: plainText(card.title || card.text) });
    });
    y += h + gap;
  }
  return { body: b.join(""), h: y - gap, hot };
}

export function licenseSection(ctx: Ctx, s: LicenseData, box: Box): Drawn {
  const { p, i } = ctx;
  const { w } = box;
  const name = s.name.trim();
  if (!name && !s.text.trim()) return blank(ctx, box);
  const lines = richLines(s.text, 15, w - 120);
  const title = wrap(name, 26, w - 116, 700);
  const drop = (title.length - 1) * 32;
  const th = Math.max(88 + drop, 52 + drop + lines.length * 21 + 20);
  return {
    body: up(
      0.12,
      rect(0, 0, w, th, 26, p.surfaceContainerHigh) +
        pop(`${turning("sunny", 48, th / 2, 30, "spin", p.primaryContainer)}`, 0.2) +
        icon(i, "gavel", 34, th / 2 - 14, 28, p.onPrimaryContainer) +
        rows(title, 96, lines.length ? 42 : th / 2 + 9 - drop / 2, 32, 26, p.onSurface, { weight: 700 }) +
        rich(lines, 96, 68 + drop, 15, 21, p.onSurfaceVariant, p),
    ),
    h: th,
    hot: s.url?.trim() ? [{ x: 0, y: 0, w, h: th, url: s.url.trim(), alt: name || "License" }] : richHots(lines, 96, 68 + drop, 15, 21),
  };
}

// Text
type AlertKind = "NOTE" | "TIP" | "IMPORTANT" | "WARNING" | "CAUTION";

const ALERTS: Record<AlertKind, { icon: string; bg: string; fg: string; label: string }> = {
  NOTE: { icon: "info", bg: "secondaryContainer", fg: "onSecondaryContainer", label: "Note" },
  TIP: { icon: "lightbulb", bg: "tertiaryContainer", fg: "onTertiaryContainer", label: "Tip" },
  IMPORTANT: { icon: "priority_high", bg: "primaryContainer", fg: "onPrimaryContainer", label: "Important" },
  WARNING: { icon: "warning", bg: "tertiaryContainer", fg: "onTertiaryContainer", label: "Warning" },
  CAUTION: { icon: "error", bg: "errorContainer", fg: "onErrorContainer", label: "Caution" },
};

type Md =
  | { kind: "heading"; text: string }
  | { kind: "para"; text: string }
  | { kind: "quote"; text: string }
  | { kind: "code"; lines: string[] }
  | { kind: "bullets"; items: string[]; ordered: boolean }
  | { kind: "alert"; name: AlertKind; text: string };

export function parseMarkdown(md: string): Md[] {
  const out: Md[] = [];
  const lines = md.replace(/\r\n/g, "\n").split("\n");
  const bullet = /^\s*(?:[-*+]|(\d+)[.)])\s+(.*)$/;
  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    if (!line.trim()) {
      i++;
      continue;
    }
    if (/^\s*(```|~~~)/.test(line)) {
      const code: string[] = [];
      i++;
      while (i < lines.length && !/^\s*(```|~~~)/.test(lines[i])) code.push(lines[i++]);
      i++;
      if (code.length) out.push({ kind: "code", lines: code.slice(0, 20) });
      continue;
    }
    if (/^\s*>/.test(line)) {
      const buf: string[] = [];
      while (i < lines.length && /^\s*>/.test(lines[i])) buf.push(lines[i++].replace(/^\s*>\s?/, ""));
      const alert = /^\s*\[!(NOTE|TIP|IMPORTANT|WARNING|CAUTION)\]\s*(.*)$/i.exec(buf[0]);
      if (alert) out.push({ kind: "alert", name: alert[1].toUpperCase() as AlertKind, text: [alert[2], ...buf.slice(1)].join(" ").trim() });
      else out.push({ kind: "quote", text: buf.join(" ").trim() });
      continue;
    }
    const h = /^#{1,6}\s+(.*)$/.exec(line);
    if (h) {
      out.push({ kind: "heading", text: h[1].trim() });
      i++;
      continue;
    }
    const first = bullet.exec(line);
    if (first) {
      const items: string[] = [];
      for (let m; i < lines.length && (m = bullet.exec(lines[i])); i++) items.push(m[2].trim());
      out.push({ kind: "bullets", items, ordered: !!first[1] });
      continue;
    }
    const buf: string[] = [];
    while (i < lines.length && lines[i].trim() && (!buf.length || !/^\s*(```|~~~|>|#{1,6}\s)/.test(lines[i])) && (!buf.length || !bullet.test(lines[i]))) buf.push(lines[i++].trim());
    out.push({ kind: "para", text: buf.join(" ") });
  }
  return out;
}

export function textSection(ctx: Ctx, s: TextCardData, box: Box): Drawn {
  const { p, i } = ctx;
  const { w } = box;
  const blocks = parseMarkdown(s.markdown);
  if (!blocks.length) return blank(ctx, box);
  const b: string[] = [];
  const hot: Hot[] = [];
  let y = 0;
  if (s.layout === "quote") {
    const paras = blocks.filter((x) => x.kind === "para" || x.kind === "quote") as { text: string }[];
    b.push(txt(-4, 62, "“", 96, p.primary, { weight: 700, cls: "fade", delay: 0.1 }));
    const x = 62;
    // The last of several paragraphs is who said it.
    const by = paras.length > 1 ? paras[paras.length - 1].text : "";
    for (const q of by ? paras.slice(0, -1) : paras) {
      const lines = richLines(q.text, 22, w - x, 500);
      b.push(up(0.14, rich(lines, x, y + 24, 22, 31, p.onSurface, p, { weight: 500 })));
      hot.push(...richHots(lines, x, y + 24, 22, 31, { weight: 500 }));
      y += lines.length * 31 + 10;
    }
    if (by) {
      const who = richLines(by, 15, w - x, 600);
      b.push(up(0.24, rich(who, x, y + 15, 15, 21, p.onSurfaceVariant, p, { weight: 600 })));
      hot.push(...richHots(who, x, y + 15, 15, 21, { weight: 600 }));
      y += who.length * 21 + 5;
    }
    return { body: b.join(""), h: Math.max(64, y), hot };
  }
  const lead = s.layout === "lead";
  const size = lead ? 20 : 15;
  const lh = lead ? 29 : 22;
  blocks.forEach((block, n) => {
    const delay = 0.12 + n * 0.06;
    if (n) y += block.kind === "heading" ? 20 : 14;
    if (block.kind === "heading") {
      const lines = richLines(block.text, lead ? 25 : 19, w, 650);
      b.push(piece(0, y, w, lines.length * (lead ? 31 : 25), up(delay, rich(lines, 0, y + 18, lead ? 25 : 19, lead ? 31 : 25, p.onSurface, p, { weight: 650 }))));
      hot.push(...richHots(lines, 0, y + 18, lead ? 25 : 19, lead ? 31 : 25, { weight: 650 }));
      y += lines.length * (lead ? 31 : 25);
    } else if (block.kind === "bullets") {
      block.items.forEach((item, k) => {
        const lines = richLines(item, size, w - 28);
        const mark = block.ordered ? txt(4, y + size, `${k + 1}.`, size, p.primary, { weight: 700 }) : `<circle cx="8" cy="${y + size * 0.68}" r="4" fill="${p.primary}"/>`;
        b.push(piece(0, y, w, lines.length * lh, up(delay + k * 0.04, mark + rich(lines, 28, y + size, size, lh, p.onSurfaceVariant, p))));
        hot.push(...richHots(lines, 28, y + size, size, lh));
        y += lines.length * lh + 6;
      });
      y -= 6;
    } else if (block.kind === "code") {
      const code = block.lines.flatMap((l) => {
        const pad = Math.min(w / 2, monoWidth(/^\s*/.exec(l)![0], 14));
        return monoWrap(l.trimStart(), 14, w - 36 - pad, w - 52 - pad).map((part, k) => ({ part, x: 18 + pad + (k ? 16 : 0) }));
      });
      const h = code.length * 24 + 26;
      b.push(up(delay, rect(0, y, w, h, 18, p.surfaceContainerHighest) + code.map((l, k) => txt(l.x, y + 30 + k * 24, l.part, 14, p.onSurface, { mono: true })).join("")));
      y += h;
    } else if (block.kind === "quote") {
      const lines = richLines(block.text, size, w - 24);
      b.push(piece(0, y, w, lines.length * lh, up(delay, rect(0, y, 4, lines.length * lh, 2, p.primary) + rich(lines, 24, y + size, size, lh, p.onSurfaceVariant, p))));
      hot.push(...richHots(lines, 24, y + size, size, lh));
      y += lines.length * lh;
    } else if (block.kind === "alert") {
      const m = ALERTS[block.name];
      const lines = richLines(block.text, 15, w - 84);
      const h = Math.max(68, 42 + lines.length * 21 + 12);
      b.push(up(delay, rect(0, y, w, h, 22, p[m.bg]) + `<circle cx="34" cy="${y + 34}" r="17" fill="${mix(p[m.bg], p.surfaceContainerLow, 0.55)}"/>` + icon(i, m.icon, 23, y + 23, 22, p[m.fg]) + txt(64, y + (lines.length ? 32 : 39), m.label, 15, p[m.fg], { weight: 700 }) + rich(lines, 64, y + 54, 15, 21, p[m.fg], { ...p, primary: p[m.fg] })));
      hot.push(...richHots(lines, 64, y + 54, 15, 21));
      y += h;
    } else {
      const lines = richLines(block.text, size, w);
      b.push(piece(0, y, w, lines.length * lh, up(delay, rich(lines, 0, y + size, size, lh, lead ? p.onSurface : p.onSurfaceVariant, p))));
      hot.push(...richHots(lines, 0, y + size, size, lh));
      y += lines.length * lh;
    }
  });
  return { body: b.join(""), h: y, hot };
}

// Call to action
export function ctaSection(ctx: Ctx, s: CtaData, box: Box): Drawn {
  const { p, i, c } = ctx;
  const { w } = box;
  const buttons = s.buttons.filter((x) => x.label.trim()).slice(0, 3);
  const center = s.align === "center";
  const size = 16;
  const pieces: Bit[] = buttons.map((btn, n) => {
    const label = wrap(btn.label, size, w - 48, 600);
    const bw = Math.min(w, 48 + Math.max(...label.map((l) => textWidth(l, size, 600))));
    const bh = 48 + (label.length - 1) * 21;
    const [bg, fg, stroke] = btn.style === "filled" ? [p.primary, p.onPrimary, ""] : btn.style === "outlined" ? ["none", p.onSurfaceVariant, p.outline] : [p.secondaryContainer, p.onSecondaryContainer, ""];
    return { w: bw, h: bh, url: buttonUrl(c, btn.url.trim()), alt: btn.label, draw: (x: number, y: number) => pop(rect(x + 1, y + 1, bw - 2, bh - 2, 23, bg, stroke ? ` stroke="${stroke}" stroke-width="1.5"` : "") + rows(label, x + bw / 2, y + 30, 21, size, fg, { weight: 600, anchor: "middle" }), 0.24 + n * 0.08) };
  });
  const text = s.compact ? "" : s.body.trim();
  // The buttons of a banner need to leave the words some room.
  if (box.head && pieces.reduce((a, x) => a + x.w + 8, 0) < w * 0.62) return banner(box.head);
  if (box.head) return stacked(box.head);
  if (!text && !pieces.length) return blank(ctx, box);
  const lines = text ? richLines(text, 17, w) : [];
  const o = { anchor: center ? ("middle" as const) : ("start" as const) };
  const body = piece(0, 0, w, lines.length * 25, up(0.12, rich(lines, center ? w / 2 : 0, 17, 17, 25, p.onSurfaceVariant, p, o)));
  const y = lines.length ? lines.length * 25 + 18 : 0;
  const f = shifted(flow(pieces, w, 48, 8, center), 0, y);
  return { body: body + f.body, h: pieces.length ? y + f.h : y - 18, hot: [...richHots(lines, center ? w / 2 : 0, 17, 17, 25, o), ...f.hot!] };

  // One low line: icon, heading and a word or two on the left, the buttons on the right.
  function banner({ title, icon: name, look }: NonNullable<Box["head"]>): Drawn {
    const side = pieces.reduce((a, x) => a + x.w + 8, 0);
    const badge = (look.heading ?? "badge") === "badge";
    const tx = badge ? 62 : 0;
    const space = w - tx - side - 12;
    const head = look.heading === "none" || !title.trim() ? [] : wrap(title, 19, space, 650);
    const note = text ? richLines(text, 15, space) : [];
    const tall = head.length * 24 + note.length * 20;
    const h = Math.max(48, tall);
    const top = (h - tall) / 2;
    const b = [
      badge ? pop(`<path d="${shape(look.shape ?? "cookie", 24, h / 2, 24)}" fill="${p.primaryContainer}"/>` + icon(i, name, 12, h / 2 - 12, 24, p.onPrimaryContainer), 0.05) : "",
      rows(head, tx, top + 18, 24, 19, p.onSurface, { weight: 650, cls: "up", delay: 0.05 }),
      up(0.12, rich(note, tx, top + head.length * 24 + 15, 15, 20, p.onSurfaceVariant, p)),
    ];
    const f = shifted(flow(pieces, side, 48, 8), w - side + 8, (h - 48) / 2);
    return { body: piece(0, 0, tx + space, h, b.join("")) + f.body, h, hot: f.hot };
  }

  // The same with the buttons in a row of their own.
  function stacked(head: NonNullable<Box["head"]>): Drawn {
    const own = pieces.splice(0);
    const top = banner(head);
    const f = shifted(flow(own, w, 48, 8), 0, top.h + 14);
    return { body: top.body + f.body, h: top.h + 14 + f.h, hot: f.hot };
  }
}

// Links
export function linksSection(ctx: Ctx, s: LinksData, box: Box): Drawn {
  const { p, i } = ctx;
  const { w } = box;
  const items = s.items.filter((x) => x.label.trim());
  if (!items.length) return blank(ctx, box);
  if (s.layout === "chips") {
    return flow(items.map((x, n) => ({ ...chipBox(ctx, x.label, { icon: x.icon || "link", max: w }), url: x.url.trim(), alt: x.label, draw: (cx, cy) => chip(i, p, cx, cy, x.label, { icon: x.icon || "link", style: "tonal", delay: 0.1 + n * 0.05, max: w })[0] })), w, 36, 8);
  }
  const cols = s.layout === "grid" && w >= 500 ? 2 : 1;
  const cw = (w - (cols - 1) * 10) / cols;
  const wide = (n: number) => (cols > 1 && n === items.length - 1 && n % cols === 0 ? w : cw);
  const hot: Hot[] = [];
  const text = items.map((x, n) => wrap(x.label, 16, wide(n) - 110, 500));
  let y = 0;
  let tall = 0;
  const b = items.map((item, n) => {
    const x = (n % cols) * (cw + 10);
    const rw = wide(n);
    if (n % cols === 0) {
      y += n ? tall + 8 : 0;
      tall = 52 + (Math.max(...text.slice(n, n + cols).map((l) => l.length)) - 1) * 21;
    }
    if (item.url.trim()) hot.push({ x, y, w: rw, h: tall, url: item.url.trim(), alt: item.label });
    return piece(x, y, rw, tall, up(0.12 + n * 0.06, rect(x, y, rw, tall, 18, p.surfaceContainerHigh) + `<circle cx="${x + 30}" cy="${y + 26}" r="16" fill="${p.secondaryContainer}"/>` + icon(i, item.icon || "link", x + 21, y + 17, 18, p.onSecondaryContainer) + rows(text[n], x + 60, y + 32, 21, 16, p.onSurface, { weight: 500 }) + icon(i, "arrow_outward", x + rw - 34, y + 17, 18, p.onSurfaceVariant)));
  });
  return { body: b.join(""), h: y + tall, hot };
}

// Badges: a label and a value side by side, the natural home for tags.
export function badgesSection(ctx: Ctx, s: BadgesData, box: Box): Drawn {
  const { p, i } = ctx;
  const items = s.items.filter((x) => x.label.trim() || x.value.trim());
  if (!items.length) return blank(ctx, box);
  return flow(
    items.map((x, n) => {
      const wide = (list: string[], size: number, weight: number) => Math.max(...list.map((l) => textWidth(l, size, weight)));
      const value = x.value.trim() ? wrap(x.value, 15, box.w * 0.52, 650) : [];
      const label = x.label.trim() ? wrap(x.label, 14, box.w * 0.32, 500) : [];
      const iw = x.icon ? 26 : 0;
      const lw = label.length ? wide(label, 14, 500) + 12 : 0;
      const left = iw || lw ? 14 + iw + lw : 0;
      const right = value.length ? wide(value, 15, 650) + 28 : 0;
      const h = 40 + (Math.max(value.length, label.length, 1) - 1) * 19;
      const start = left ? 6 : 20;
      const tone = x.tone ?? "primary";
      const T = tone[0].toUpperCase() + tone.slice(1);
      const [bg, fg] = tone === "neutral" ? [p.surfaceContainerHighest, p.onSurface] : [p[`${tone}Container`], p[`on${T}Container`]];
      const total = left + right;
      return {
        w: total,
        h,
        url: x.url?.trim(),
        alt: [x.label, x.value].filter(Boolean).join(": "),
        draw: (cx: number, cy: number) =>
          pop(
            rect(cx, cy, total, h, 20, p.surfaceContainerHigh) +
              (value.length ? `<path d="M${(cx + left + start).toFixed(1)} ${cy}H${(cx + total - 20).toFixed(1)}a20 20 0 0 1 20 20v${h - 40}a20 20 0 0 1 -20 20H${(cx + left + start).toFixed(1)}a${start} ${start} 0 0 1 ${-start} ${-start}v${-(h - start * 2)}a${start} ${start} 0 0 1 ${start} ${-start}Z" fill="${bg}"/>` : "") +
              (x.icon ? icon(i, x.icon, cx + 14, cy + h / 2 - 9, 18, p.primary) : "") +
              rows(label, cx + 14 + iw, cy + h / 2 + 5 - (label.length - 1) * 9.5, 19, 14, p.onSurfaceVariant, { weight: 500 }) +
              rows(value, cx + left + right / 2, cy + h / 2 + 5.5 - (value.length - 1) * 9.5, 19, 15, fg, { weight: 650, anchor: "middle" }),
            0.1 + n * 0.05,
          ),
      };
    }),
    box.w, 40, 8, s.align === "center",
  );
}

// Table: one row per line, cells split with |. A lone yes or no turns into a mark.
export function parseTable(text: string): string[][] {
  return text
    .split(/\r?\n/)
    .filter((l) => l.trim() && !/^\s*\|?[\s:|-]+\|?\s*$/.test(l))
    .map((l) => l.trim().replace(/^\||\|$/g, "").split("|").map((x) => x.trim()));
}

const YES = /^(yes|y|true|✓|✔|✅|да)$/i;
const NO = /^(no|n|false|✗|✘|❌|x|нет)$/i;

export function tableSection(ctx: Ctx, s: TableData, box: Box): Drawn {
  const { p, i } = ctx;
  const { w } = box;
  const body = parseTable(s.rows).slice(0, 24);
  if (!body.length) return blank(ctx, box);
  const cols = Math.min(6, Math.max(...body.map((r) => r.length)));
  // A column gets the width its text asks for. When that is too much, the long ones give way first,
  // and none goes under its longest word.
  const cell = (c: number, of: (text: string) => number) => Math.max(...body.map((r) => of(r[c] ?? ""))) + 34;
  const least = Array.from({ length: cols }, (_, c) => Math.min(w / cols, cell(c, (x) => Math.max(0, ...x.split(/\s+/).map((word) => textWidth(word, 15, 650))))));
  const want = least.map((v, c) => Math.max(v, Math.min(320, cell(c, (x) => textWidth(x, 15, 600)))));
  const sum = (list: number[]) => list.reduce((a, v) => a + v, 0);
  const spare = sum(want) - sum(least);
  const squeeze = sum(want) > w ? Math.max(0, (w - sum(least)) / Math.max(1, spare)) : 1;
  const fitted = want.map((v, c) => least[c] + (v - least[c]) * squeeze);
  const widths = fitted.map((v) => v * (w / sum(fitted)));
  const b: string[] = [];
  const hot: Hot[] = [];
  let y = 0;
  body.forEach((r, n) => {
    const head = n === 0 && body.length > 1;
    const cells = widths.map((cw, c) => richLines(r[c] ?? "", 15, cw - 28, head ? 650 : c === 0 ? 600 : 400));
    const h = Math.max(1, ...cells.map((x) => x.length)) * 20 + (cells.some((x) => x.some((l) => l.some((word) => word.url))) ? 36 : head ? 22 : 24);
    const g = [head ? rect(0, y, w, h, 16, p.secondaryContainer) : n % 2 === 0 ? "" : rect(0, y, w, h, 16, p.surfaceContainerHigh)];
    let x = 0;
    widths.forEach((cw, c) => {
      const raw = r[c] ?? "";
      const mark = !head && c > 0 && (YES.test(raw) ? "check" : NO.test(raw) ? "close" : "");
      if (mark) g.push(`<circle cx="${x + 26}" cy="${y + h / 2}" r="12" fill="${mark === "check" ? p.primary : p.surfaceContainerHighest}"/>` + icon(i, mark, x + 18, y + h / 2 - 8, 16, mark === "check" ? p.onPrimary : p.onSurfaceVariant));
      else if (cells[c].length) hot.push(...richHots(cells[c], x + 14, y + (h - cells[c].length * 20) / 2 + 15, 15, 20, { weight: head ? 650 : c === 0 ? 600 : 400 }));
      if (!mark) g.push(rich(cells[c], x + 14, y + (h - cells[c].length * 20) / 2 + 15, 15, 20, head ? p.onSecondaryContainer : c === 0 ? p.onSurface : p.onSurfaceVariant, p, { weight: head ? 650 : c === 0 ? 600 : 400 }));
      x += cw;
    });
    b.push(piece(0, y, w, h, up(0.1 + n * 0.05, g.join(""))));
    y += h + (head ? 4 : 0);
  });
  return { body: b.join(""), h: y, hot };
}

// Progress bars
export function progressSection(ctx: Ctx, s: ProgressData, box: Box): Drawn {
  const { p } = ctx;
  const { w } = box;
  const items = s.items.filter((x) => x.label.trim());
  if (!items.length) return blank(ctx, box);
  const b: string[] = [];
  let y = 0;
  items.forEach((x, n) => {
    const v = Math.max(0, Math.min(100, parseFloat(x.value) || 0));
    const note = x.note?.trim() ? richLines(x.note, 14, w) : [];
    const text = wrap(x.label, 17, w - 70, 600);
    const drop = (text.length - 1) * 22;
    const label = rows(text, 0, y + 16, 22, 17, p.onSurface, { weight: 600 });
    y += drop;
    b.push(up(0.1 + n * 0.07, label + txt(w, y + 16, `${Math.round(v)}%`, 16, p.primary, { weight: 700, anchor: "end" }) + rect(0, y + 28, w, 14, 7, p.surfaceContainerHighest)));
    if (v) b.push(`<g class="grow" style="animation-delay:${(0.25 + n * 0.08).toFixed(2)}s">${rect(0, y + 28, Math.max(14, (w * v) / 100), 14, 7, n % 3 === 1 ? p.tertiary : n % 3 === 2 ? p.secondary : p.primary)}</g>`);
    y += 42;
    if (note.length) {
      b.push(rich(note, 0, y + 20, 14, 19, p.onSurfaceVariant, p));
      y += note.length * 19 + 8;
    }
    y += 22;
  });
  return { body: b.join(""), h: y - 22 };
}
