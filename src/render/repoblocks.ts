import { CARD_SHAPES, groupCard, sectionTitle, statTile, W, type Ctx } from "./blocks";
import { chip, esc, fit, icon, mix, monoFit, monoWidth, pop, shape, svg, textWidth, txt, wrap } from "./kit";
import type { Palette, ShapeName } from "./types";

// Cards for repository mode. They are built from the same pieces as the profile cards:
// a rounded surface, a section title, tiles and rows, and the same entrance animations.

export function compact(n: number) {
  if (n >= 1e6) return `${(n / 1e6).toFixed(1).replace(/\.0$/, "")}M`;
  if (n >= 1e3) return `${(n / 1e3).toFixed(1).replace(/\.0$/, "")}k`;
  return String(n);
}

function surface(ctx: Ctx, h: number, title: string, ic: string) {
  const { p } = ctx;
  return `<rect width="${W}" height="${h}" rx="32" fill="${p.surfaceContainerLow}"/>` + sectionTitle(28, 26, title, ic, ctx);
}

// An empty card keeps its title and shows a dashed outline, like the empty days of the activity card.
function empty(ctx: Ctx, title: string, ic: string) {
  const { c, p } = ctx;
  const h = 170;
  const body =
    surface(ctx, h, title, ic) +
    `<rect x="29" y="87" width="${W - 58}" height="56" rx="18" fill="none" stroke="${p.outlineVariant}" stroke-width="1.5" stroke-dasharray="4 4"/>`;
  return svg(W, h, body, title, c.motion);
}

// Stars, forks, issues and more: tiles you choose, then the build state, release date and topics.
export function repostats(ctx: Ctx) {
  const { c, d, p, i } = ctx;
  const s = c.repostats;
  const info = d.repo;
  const gap = 12;
  const cols = Math.max(1, Math.min(4, s.tiles.length));
  const rows = Math.ceil(s.tiles.length / cols);
  const tw = (W - 56 - gap * (cols - 1)) / cols;
  const b: string[] = [];
  s.tiles.forEach((t, n) => {
    const shown = t.kind === "release" && !info?.release ? { ...t, label: s.noRelease } : t;
    b.push(statTile(ctx, shown, n, 28 + (n % cols) * (tw + gap), 86 + Math.floor(n / cols) * 106, tw, 96));
  });
  let x = 28;
  const y = 86 + rows * 106 + 6;
  let delay = 0.4;
  let chips = 0;
  if (s.showBuild && info?.ci) {
    const ci = info.ci.state;
    const [bg, fg, ic, label] =
      ci === "passing" ? [p.tertiaryContainer, p.onTertiaryContainer, "check_circle", s.passing] : ci === "failing" ? [p.errorContainer, p.onErrorContainer, "cancel", s.failing] : [p.secondaryContainer, p.onSecondaryContainer, "sync", s.running];
    const w = 14 + 18 + 8 + textWidth(label, 15, 600) + 20;
    b.push(
      pop(
        `<rect x="${x}" y="${y}" width="${w.toFixed(1)}" height="36" rx="18" fill="${bg}"/>` + icon(i, ic, x + 14, y + 9, 18, fg) + txt(x + 14 + 18 + 8, y + 23, label, 15, fg, { weight: 600 }),
        delay,
      ),
    );
    x += w + 8;
    delay += 0.06;
    chips++;
  }
  if (s.showDate && info?.release?.date) {
    const [g, w] = chip(i, p, x, y, info.release.date.slice(0, 10), { icon: "schedule", delay, style: "tonal" });
    b.push(g);
    x += w + 8;
    delay += 0.06;
    chips++;
  }
  if (s.showTopics) {
    for (const topic of info?.topics ?? []) {
      const [, w] = chip(i, p, 0, 0, topic, {});
      if (x + w > W - 28) break;
      b.push(chip(i, p, x, y, topic, { delay })[0]);
      x += w + 8;
      delay += 0.05;
      chips++;
    }
  }
  const h = chips ? y + 36 + 18 : y + 12;
  return svg(W, h, surface(ctx, h, s.title, "monitoring") + b.join(""), s.title, c.motion);
}

export function features(ctx: Ctx) {
  return groupCard(ctx, ctx.c.features.title, "bolt", ctx.c.features.groups);
}

const LANG_NOTE = new Set(["Markdown", "Text"]);

function shellComment(line: string) {
  return /^\s*(#|\/\/)/.test(line);
}

// Install, build and usage share one layout: a caption and a block of commands.
function codeCard(ctx: Ctx, card: { title: string; caption: string; lines: string[] }, ic: string, tag: string) {
  const { c, p } = ctx;
  const lines = card.lines.filter((l) => l.trim()).slice(0, 10);
  if (!lines.length) return empty(ctx, card.title, ic);
  const b: string[] = [];
  let y = 86;
  const caption = card.caption.trim() ? wrap(card.caption, 15, W - 56, 400, 2) : [];
  caption.forEach((line, n) => {
    b.push(txt(28, y + 14 + n * 21, line, 15, p.onSurfaceVariant, { cls: "up", delay: 0.12 + n * 0.05 }));
  });
  if (caption.length) y += caption.length * 21 + 12;
  const lh = 28;
  const h = lines.length * lh + 36;
  const size = 15;
  const left = 28 + 20;
  b.push(`<g class="up" style="animation-delay:.2s">`);
  b.push(`<rect x="28" y="${y}" width="${W - 56}" height="${h}" rx="22" fill="${p.surfaceContainerHighest}"/>`);
  // language tag in the corner, like a code fence label
  const tagW = textWidth(tag, 12, 600) + 20;
  b.push(`<rect x="${W - 28 - 16 - tagW}" y="${y + 12}" width="${tagW}" height="26" rx="9" fill="${p.surfaceContainer}"/>`);
  b.push(txt(W - 28 - 16 - tagW / 2, y + 29, tag, 12, p.onSurfaceVariant, { weight: 600, anchor: "middle" }));
  lines.forEach((raw, n) => {
    const ly = y + 18 + n * lh + 18;
    const note = shellComment(raw);
    const prompt = note ? "" : "$ ";
    const room = W - 56 - 40 - (n === 0 ? tagW + 24 : 0);
    const text = monoFit(raw.replace(/^\s*\$\s+/, ""), size, room - monoWidth(prompt, size));
    if (!note) b.push(txt(left, ly, "$", size, p.primary, { weight: 600, mono: true }));
    b.push(txt(left + monoWidth(prompt, size), ly, text, size, note ? p.onSurfaceVariant : p.onSurface, { mono: true }));
  });
  b.push("</g>");
  y += h + 22;
  return svg(W, y, surface(ctx, y, card.title, ic) + b.join(""), card.title, c.motion);
}

export const install = (ctx: Ctx) => codeCard(ctx, ctx.c.install, "download", "bash");
export const build = (ctx: Ctx) => codeCard(ctx, ctx.c.build, "build", "bash");
export const usage = (ctx: Ctx) => codeCard(ctx, ctx.c.usage, "play_arrow", "bash");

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

export function shortcuts(ctx: Ctx) {
  const { c, p } = ctx;
  const s = c.shortcuts;
  const items = s.items.filter((x) => x.keys.trim()).slice(0, 8);
  if (!items.length) return empty(ctx, s.title, "keyboard");
  const parts = items.map((it) => it.keys.split("+").map((k) => k.trim()).filter(Boolean));
  const capsWidth = (keys: string[]) => keys.reduce((a, k) => a + Math.max(30, textWidth(k, 13, 600) + 20), 0) + Math.max(0, keys.length - 1) * 18;
  const two = items.length > 3 && parts.every((k) => capsWidth(k) <= 150);
  const cols = two ? 2 : 1;
  const cw = (W - 56 - (cols - 1) * 12) / cols;
  const row = 52;
  const b: string[] = [];
  items.forEach((it, n) => {
    const col = n % cols;
    const x = 28 + col * (cw + 12);
    const y = 86 + Math.floor(n / cols) * row;
    b.push(`<g class="up" style="animation-delay:${(0.12 + n * 0.07).toFixed(2)}s">`);
    b.push(`<rect x="${x}" y="${y}" width="${cw}" height="${row - 8}" rx="16" fill="${p.surfaceContainerHigh}"/>`);
    let kx = x + 14;
    parts[n].forEach((k, ki) => {
      if (ki) {
        b.push(txt(kx + 9, y + 28, "+", 15, p.onSurfaceVariant, { weight: 600, anchor: "middle" }));
        kx += 18;
      }
      const [g, w] = cap(kx, y + 7, k, p);
      b.push(g);
      kx += w;
    });
    b.push(txt(kx + 14, y + 28, fit(it.label, 16, x + cw - kx - 28, 500), 16, p.onSurface, { weight: 500 }));
    b.push("</g>");
  });
  const h = 86 + Math.ceil(items.length / cols) * row + 6;
  return svg(W, h, surface(ctx, h, s.title, "keyboard") + b.join(""), s.title, c.motion);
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

export function architecture(ctx: Ctx) {
  const { c, p, i } = ctx;
  const a = c.architecture;
  const all = parseTree(a.tree);
  if (!all.length) return empty(ctx, a.title, "account_tree");
  const MAX = 18;
  const nodes = all.slice(0, MAX);
  const more = all.length - nodes.length;
  const row = 36;
  const indent = 28;
  const left = 28 + 18;
  const top = 86 + 12;
  const b: string[] = [];
  // Where notes line up: past the longest name on screen, within reach of the right edge.
  const reach = Math.max(...nodes.map((n) => left + n.depth * indent + 34 + monoWidth(n.name, 15)));
  const noteX = Math.min(reach + 26, W - 28 - 200);
  const mids = nodes.map((_, k) => top + k * row + row / 2);
  nodes.forEach((n, k) => {
    const ix = left + n.depth * indent;
    const mid = mids[k];
    // Branch: from the parent's column down to this row, with a rounded elbow into the icon.
    if (n.depth > 0) {
      let parent = k - 1;
      while (parent >= 0 && nodes[parent].depth >= n.depth) parent--;
      if (parent >= 0) {
        const px = left + nodes[parent].depth * indent + 13;
        const from = mids[parent] + 15;
        b.push(`<path d="M${px} ${from} V${mid - 9} Q${px} ${mid} ${px + 9} ${mid} H${ix - 2}" fill="none" stroke="${p.outlineVariant}" stroke-width="2" stroke-linecap="round" class="fade" style="animation-delay:${(0.1 + k * 0.04).toFixed(2)}s"/>`);
      }
    }
    const g: string[] = [];
    if (n.dir) {
      g.push(`<circle cx="${ix + 13}" cy="${mid}" r="14" fill="${p.secondaryContainer}"/>`);
      g.push(icon(i, nodes[k + 1] && nodes[k + 1].depth > n.depth ? "folder_open" : "folder", ix + 4, mid - 9, 18, p.onSecondaryContainer));
    } else {
      const ic = FILE_ICONS.find(([re]) => re.test(n.name))?.[1] ?? "description";
      g.push(icon(i, ic, ix + 4, mid - 9, 18, p.onSurfaceVariant));
    }
    const name = monoFit(n.name, 15, Math.max(60, (n.note ? noteX - 12 : W - 56) - (ix + 34)));
    g.push(txt(ix + 34, mid + 5, name, 15, n.dir ? p.primary : p.onSurface, { weight: n.dir ? 700 : 500, mono: true }));
    if (n.note) g.push(txt(Math.max(noteX, ix + 34 + monoWidth(name, 15) + 16), mid + 5, fit(n.note, 15, W - 28 - 20 - Math.max(noteX, ix + 34 + monoWidth(name, 15) + 16), 400), 15, p.onSurfaceVariant));
    b.push(`<g class="up" style="animation-delay:${(0.1 + k * 0.05).toFixed(2)}s">${g.join("")}</g>`);
  });
  if (more > 0) b.push(txt(left, top + nodes.length * row + 18, `+ ${more}`, 14, p.onSurfaceVariant, { weight: 600 }));
  const inner = nodes.length * row + (more > 0 ? 30 : 12);
  const h = 86 + inner + 30;
  const back = `<rect x="28" y="86" width="${W - 56}" height="${inner + 12}" rx="24" fill="${p.surfaceContainerHigh}"/>`;
  return svg(W, h, surface(ctx, h, a.title, "account_tree") + back + b.join(""), a.title, c.motion);
}

// Languages: the same segmented bar and legend as the activity card.
export function languages(ctx: Ctx) {
  const { c, d, p } = ctx;
  const langs = d.languages.filter(([n]) => !LANG_NOTE.has(n));
  if (!langs.length) return empty(ctx, c.languages.title, "code");
  const total = langs.reduce((a, [, v]) => a + v, 0) || 1;
  const legend: [number, number, string][] = [];
  let x = 28;
  let rowN = 0;
  for (const [name, v] of langs) {
    const label = `${name} ${((100 * v) / total).toFixed(1)}%`.replace(".0%", "%");
    const lw = 15 + textWidth(label, 14, 500) + 18;
    if (x + lw > W - 28) {
      x = 28;
      rowN++;
    }
    legend.push([x, rowN, label]);
    x += lw;
  }
  const surf = p.surfaceContainerLow;
  const colors = [p.primary, p.tertiary, p.secondary, mix(p.primary, surf, 0.45), mix(p.tertiary, surf, 0.45), mix(p.secondary, surf, 0.45), p.outline, p.outlineVariant];
  const by = 92;
  const bw = W - 56;
  const gaps = 4 * (langs.length - 1);
  const widths = langs.map(([, v]) => Math.max(8, ((bw - gaps) * v) / total));
  const k = (bw - gaps) / (widths.reduce((a, v) => a + v, 0) || 1);
  let sx = 28;
  const segs = widths.map((sw, n) => {
    const r = `<rect x="${sx.toFixed(1)}" y="${by}" width="${(sw * k).toFixed(1)}" height="14" rx="7" fill="${colors[n % colors.length]}"/>`;
    sx += sw * k + 4;
    return r;
  });
  const b = [`<g class="grow" style="animation-delay:.2s">${segs.join("")}</g>`];
  legend.forEach(([lx, lrow, label], n) => {
    const ly = by + 42 + lrow * 26;
    b.push(pop(`<circle cx="${lx + 5}" cy="${ly - 5}" r="5" fill="${colors[n % colors.length]}"/>` + txt(lx + 15, ly, label, 14, p.onSurfaceVariant, { weight: 500 }), 0.4 + n * 0.06, "fade"));
  });
  const h = by + 42 + rowN * 26 + 22;
  return svg(W, h, surface(ctx, h, c.languages.title, "code") + b.join(""), c.languages.title, c.motion);
}

// Get involved: any number of cards with an icon, a heading and text, two to a row.
export function contributing(ctx: Ctx) {
  const { c, p, i } = ctx;
  const s = c.contributing;
  const cards = s.cards.filter((x) => x.title.trim() || x.text.trim()).slice(0, 6);
  if (!cards.length) return empty(ctx, s.title, "handshake");
  const gap = 12;
  const cols = cards.length === 1 ? 1 : 2;
  const tw = (W - 56 - gap * (cols - 1)) / cols;
  const wrapped = cards.map((x) => wrap(x.text, 15, tw - 56, 400, 5));
  const rows = Math.ceil(cards.length / cols);
  const heights: number[] = [];
  for (let r = 0; r < rows; r++) {
    const lines = Math.max(...wrapped.slice(r * cols, r * cols + cols).map((w) => w.length));
    heights.push(24 + 52 + Math.max(1, lines) * 21 + 24);
  }
  const b: string[] = [];
  let y = 86;
  cards.forEach((card, n) => {
    const r = Math.floor(n / cols);
    const col = n % cols;
    const lead = (r + col) % 2 === 0;
    const x = 28 + col * (tw + gap);
    if (col === 0 && r > 0) y += heights[r - 1] + gap;
    const th = heights[r];
    b.push(`<g class="up" style="animation-delay:${(0.12 + n * 0.1).toFixed(2)}s">`);
    b.push(`<rect x="${x.toFixed(1)}" y="${y}" width="${tw.toFixed(1)}" height="${th}" rx="26" fill="${lead ? p.primaryContainer : p.surfaceContainerHigh}"/>`);
    b.push(pop(`<path class="${lead ? "spin" : "spin-r"}" d="${shape(CARD_SHAPES[n % CARD_SHAPES.length], x + 52, y + 50, 26)}" fill="${lead ? p.primary : p.secondaryContainer}"/>`, 0.2 + n * 0.1));
    b.push(icon(i, card.icon || "star", x + 40, y + 38, 24, lead ? p.onPrimary : p.onSecondaryContainer));
    b.push(txt(x + 92, y + 58, fit(card.title, 20, tw - 116, 650), 20, lead ? p.onPrimaryContainer : p.onSurface, { weight: 650 }));
    wrapped[n].forEach((line, li) => b.push(txt(x + 22, y + 96 + li * 21, line, 15, lead ? p.onPrimaryContainer : p.onSurfaceVariant)));
    b.push("</g>");
  });
  const h = 86 + heights.reduce((a, v) => a + v, 0) + gap * (rows - 1) + 28;
  return svg(W, h, surface(ctx, h, s.title, "group") + b.join(""), s.title, c.motion);
}

export function license(ctx: Ctx) {
  const { c, p, i } = ctx;
  const s = c.license;
  const name = s.name.trim();
  if (!name && !s.text.trim()) return empty(ctx, s.title, "gavel");
  const lines = wrap(s.text, 15, W - 56 - 120, 400, 2).filter(Boolean);
  const th = Math.max(88, 52 + lines.length * 21 + 20);
  const y = 86;
  const b: string[] = [];
  b.push(`<g class="up" style="animation-delay:.12s">`);
  b.push(`<rect x="28" y="${y}" width="${W - 56}" height="${th}" rx="26" fill="${p.surfaceContainerHigh}"/>`);
  b.push(pop(`<path class="spin" d="${shape("sunny", 76, y + th / 2, 30)}" fill="${p.primaryContainer}"/>`, 0.2));
  b.push(icon(i, "gavel", 62, y + th / 2 - 14, 28, p.onPrimaryContainer));
  b.push(txt(124, y + 42, fit(name || s.title, 26, W - 56 - 120, 700), 26, p.onSurface, { weight: 700 }));
  lines.forEach((line, n) => b.push(txt(124, y + 68 + n * 21, line, 15, p.onSurfaceVariant)));
  b.push("</g>");
  const h = y + th + 28;
  return svg(W, h, surface(ctx, h, s.title, "gavel") + b.join(""), s.title, c.motion);
}

// Screenshots: a Material 3 carousel that moves on by itself, or a grid.
export function screenshots(ctx: Ctx) {
  const { c, p, i } = ctx;
  const s = c.screenshots;
  const ic = "photo_library";
  const items = s.items.filter((x) => x.image);
  if (!items.length) return empty(ctx, s.title, ic);
  const b: string[] = [];
  let y = 86;
  const caption = s.caption.trim() ? wrap(s.caption, 15, W - 56, 400, 2) : [];
  caption.forEach((line, n) => b.push(txt(28, y + 14 + n * 21, line, 15, p.onSurfaceVariant, { cls: "up", delay: 0.12 + n * 0.05 })));
  if (caption.length) y += caption.length * 21 + 12;

  const label = (x: number, ly: number, text: string, room: number) => {
    if (!text.trim()) return "";
    const t = fit(text, 15, room - 28, 600);
    const w = textWidth(t, 15, 600) + 28;
    return `<rect x="${x}" y="${ly}" width="${w.toFixed(1)}" height="34" rx="17" fill="${p.surfaceContainer}"/>` + txt(x + 14, ly + 22, t, 15, p.onSurface, { weight: 600 });
  };
  const img = (href: string, x: number, iy: number, w: number, h: number, inner = "") =>
    `<image href="${esc(href)}" x="${x.toFixed(1)}" y="${iy}" width="${w.toFixed(1)}" height="${h}" preserveAspectRatio="xMidYMid slice">${inner}</image>`;

  if (s.layout === "grid") {
    const gap = 12;
    const cols = items.length === 1 ? 1 : 2;
    const w = (W - 56 - gap * (cols - 1)) / cols;
    const h = Math.round(w * 0.625);
    items.forEach((shot, n) => {
      const x = 28 + (n % cols) * (w + gap);
      const gy = y + Math.floor(n / cols) * (h + gap);
      b.push(`<g class="up" style="animation-delay:${(0.12 + n * 0.08).toFixed(2)}s">`);
      b.push(`<clipPath id="sg${n}"><rect x="${x.toFixed(1)}" y="${gy}" width="${w.toFixed(1)}" height="${h}" rx="24"/></clipPath>`);
      b.push(`<rect x="${x.toFixed(1)}" y="${gy}" width="${w.toFixed(1)}" height="${h}" rx="24" fill="${p.surfaceContainerHigh}"/>`);
      b.push(`<g clip-path="url(#sg${n})">${img(shot.image, x, gy, w, h)}</g>`);
      b.push(label(x + 12, gy + h - 46, shot.caption, w - 24), "</g>");
    });
    y += Math.ceil(items.length / cols) * (h + gap) - gap + 28;
    return svg(W, y, surface(ctx, y, s.title, ic) + b.join(""), s.title, c.motion);
  }

  // Carousel: one large picture and a peek of the next. Each step the large one folds away to the left,
  // the peek grows into its place and another slides in from the right.
  const height = 390;
  const gap = 8;
  const small = items.length > 1 ? 120 : 0;
  const large = W - 56 - small - (small ? gap : 0);
  const big: [number, number] = [28, large];
  const peek: [number, number] = [28 + large + gap, small];
  const gone: [number, number] = [28, 0];
  const waiting: [number, number] = [W - 28, 0];
  // Four places are needed so a picture can return to the right without crossing the others.
  const list = [...items];
  while (items.length > 1 && list.length < 4) list.push(...items);
  const m = list.length;
  const hold = 3.2;
  const move = 0.8;
  const dur = m * (hold + move);
  const moving = c.motion && items.length > 1;
  const place = (k: number, step: number) => {
    const pos = (((k - step) % m) + m) % m;
    return pos === 0 ? big : pos === 1 ? peek : pos === m - 1 ? gone : waiting;
  };
  const times: number[] = [];
  const steps: number[] = [];
  for (let n = 0; n < m; n++) {
    times.push((n * (hold + move)) / dur, (n * (hold + move) + hold) / dur);
    steps.push(n, n);
  }
  times.push(1);
  steps.push(m);
  const splines = times.slice(1).map(() => "0.2 0 0 1").join(";");
  const anim = (attr: string, values: (string | number)[]) =>
    `<animate attributeName="${attr}" values="${values.join(";")}" keyTimes="${times.map((t) => t.toFixed(4)).join(";")}" keySplines="${splines}" calcMode="spline" dur="${dur}s" repeatCount="indefinite"/>`;
  list.forEach((shot, k) => {
    const [x, w] = place(k, 0);
    const xs = steps.map((n) => place(k, n)[0]);
    const ws = steps.map((n) => place(k, n)[1]);
    const run = moving ? anim("x", xs) + anim("width", ws) : "";
    b.push(`<clipPath id="sc${k}"><rect x="${x}" y="${y}" width="${w}" height="${height}" rx="28">${run}</rect></clipPath>`);
    b.push(`<g clip-path="url(#sc${k})">${img(shot.image, x, y, w, height, run)}`);
    // The caption shows only while the picture is the large one.
    const show = moving ? `<animate attributeName="opacity" values="${steps.map((n) => (place(k, n) === big ? 1 : 0)).join(";")}" keyTimes="${times.map((t) => t.toFixed(4)).join(";")}" dur="${dur}s" repeatCount="indefinite"/>` : "";
    b.push(`<g opacity="${place(k, 0) === big ? 1 : 0}">${show}${label(44, y + height - 50, shot.caption, large - 32)}</g></g>`);
  });
  y += height + 18;
  if (items.length > 1) {
    const dot = 8;
    const wide = 24;
    const total = (items.length - 1) * (dot + 6) + wide;
    items.forEach((_, n) => {
      const at = (step: number) => {
        const active = step % items.length;
        return { x: (W - total) / 2 + n * (dot + 6) + (n > active ? wide - dot : 0), w: n === active ? wide : dot };
      };
      const run = moving ? anim("x", steps.map((q) => at(q).x)) + anim("width", steps.map((q) => at(q).w)) : "";
      b.push(`<rect x="${at(0).x}" y="${y}" width="${at(0).w}" height="${dot}" rx="${dot / 2}" fill="${p.primary}" opacity=".8">${run}</rect>`);
    });
    y += dot + 18;
  }
  y += 6;
  return svg(W, y, surface(ctx, y, s.title, ic) + b.join(""), s.title, c.motion);
}
