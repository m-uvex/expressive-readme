import { CARD_SHAPES, groupCard, sectionTitle, W, type Ctx } from "./blocks";
import { chip, fit, icon, mix, monoFit, monoWidth, pop, shape, svg, textWidth, txt, wrap } from "./kit";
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

// Stars, forks, issues and the latest release, with the build state and topics below.
export function repostats(ctx: Ctx) {
  const { c, d, p, i } = ctx;
  const s = c.repostats;
  const info = d.repo;
  const gap = 12;
  const tw = (W - 56 - gap * 3) / 4;
  const tiles: [string, string, string, ShapeName][] = [
    ["star", String(compact(d.stars)), s.stars, "cookie"],
    ["fork_right", compact(info?.forks ?? 0), s.forks, "clover"],
    ["bug_report", compact(info?.issues ?? 0), s.issues, "sunny"],
    ["sell", info?.release?.tag ?? "–", info?.release ? s.release : s.noRelease, "flower"],
  ];
  const b: string[] = [];
  tiles.forEach(([ic, value, label, sh], n) => {
    const x = 28 + n * (tw + gap);
    const y = 86;
    b.push(`<g class="up" style="animation-delay:${(0.1 + n * 0.08).toFixed(2)}s">`);
    b.push(`<rect x="${x}" y="${y}" width="${tw}" height="96" rx="24" fill="${p.surfaceContainerHigh}"/>`);
    b.push(`<path d="${shape(sh, x + 34, y + 34, 18)}" fill="${p.primaryContainer}"/>`);
    b.push(icon(i, ic, x + 24, y + 24, 20, p.onPrimaryContainer));
    const size = value.length > 7 ? 22 : value.length > 5 ? 26 : 30;
    b.push(txt(x + 62, y + 46, fit(value, size, tw - 76, 700), size, p.onSurface, { weight: 700 }));
    b.push(txt(x + 20, y + 78, fit(label, 14, tw - 36, 500), 14, p.onSurfaceVariant, { weight: 500 }));
    b.push("</g>");
  });
  let x = 28;
  const y = 198;
  let delay = 0.4;
  if (info?.ci) {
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
  }
  if (info?.release?.date) {
    const [g, w] = chip(i, p, x, y, info.release.date.slice(0, 10), { icon: "schedule", delay, style: "tonal" });
    b.push(g);
    x += w + 8;
    delay += 0.06;
  }
  for (const topic of info?.topics ?? []) {
    const [, w] = chip(i, p, 0, 0, topic, {});
    if (x + w > W - 28) break;
    b.push(chip(i, p, x, y, topic, { delay })[0]);
    x += w + 8;
    delay += 0.05;
  }
  const h = 252;
  return svg(W, h, surface(ctx, h, c.repostats.title, "monitoring") + b.join(""), c.repostats.title, c.motion);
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

export function architecture(ctx: Ctx) {
  const { c, p, i } = ctx;
  const a = c.architecture;
  const items = a.items.filter((x) => x.name.trim() || x.text.trim()).slice(0, 8);
  if (!items.length) return empty(ctx, a.title, "account_tree");
  const row = 54;
  const b: string[] = [];
  items.forEach((it, n) => {
    const y = 86 + n * row;
    const mid = y + (row - 8) / 2;
    b.push(`<g class="up" style="animation-delay:${(0.12 + n * 0.08).toFixed(2)}s">`);
    b.push(`<rect x="28" y="${y}" width="${W - 56}" height="${row - 8}" rx="16" fill="${p.surfaceContainerHigh}"/>`);
    b.push(`<circle cx="54" cy="${mid}" r="15" fill="${p.secondaryContainer}"/>`);
    b.push(icon(i, it.name.includes(".") && !it.name.endsWith("/") ? "description" : "folder", 45, mid - 9, 18, p.onSecondaryContainer));
    let tx = 82;
    if (it.name.trim()) {
      const name = monoFit(it.name.trim(), 15, 220);
      b.push(txt(tx, mid + 5, name, 15, p.primary, { weight: 600, mono: true }));
      tx += monoWidth(name, 15) + 18;
    }
    b.push(txt(tx, mid + 6, fit(it.text, 16, W - 28 - 20 - tx, 400), 16, p.onSurfaceVariant));
    b.push("</g>");
  });
  const h = 86 + items.length * row + 6;
  return svg(W, h, surface(ctx, h, a.title, "account_tree") + b.join(""), a.title, c.motion);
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

// Contributing and translation: two tiles side by side, or one when there is nothing to translate.
export function contributing(ctx: Ctx) {
  const { c, p, i } = ctx;
  const s = c.contributing;
  const tiles: [string, string, string, ShapeName][] = [];
  if (s.text.trim()) tiles.push([s.contributeTitle, s.text, "handshake", CARD_SHAPES[0]]);
  if (s.translate.trim()) tiles.push([s.translateTitle, s.translate, "translate", CARD_SHAPES[2]]);
  if (!tiles.length) return empty(ctx, s.title, "handshake");
  const gap = 12;
  const tw = (W - 56 - gap * (tiles.length - 1)) / tiles.length;
  const wrapped = tiles.map(([, text]) => wrap(text, 15, tw - 56, 400, 5));
  const th = 24 + 52 + Math.max(...wrapped.map((w) => w.length)) * 21 + 24;
  const b: string[] = [];
  tiles.forEach(([title, , ic, sh], n) => {
    const x = 28 + n * (tw + gap);
    const y = 86;
    b.push(`<g class="up" style="animation-delay:${(0.12 + n * 0.1).toFixed(2)}s">`);
    b.push(`<rect x="${x}" y="${y}" width="${tw}" height="${th}" rx="26" fill="${n ? p.surfaceContainerHigh : p.primaryContainer}"/>`);
    b.push(pop(`<path class="${n ? "spin-r" : "spin"}" d="${shape(sh, x + 52, y + 50, 26)}" fill="${n ? p.secondaryContainer : p.primary}"/>`, 0.2 + n * 0.1));
    b.push(icon(i, ic, x + 40, y + 38, 24, n ? p.onSecondaryContainer : p.onPrimary));
    b.push(txt(x + 92, y + 58, fit(title, 20, tw - 116, 650), 20, n ? p.onSurface : p.onPrimaryContainer, { weight: 650 }));
    wrapped[n].forEach((line, li) => {
      b.push(txt(x + 22, y + 96 + li * 21, line, 15, n ? p.onSurfaceVariant : p.onPrimaryContainer));
    });
    b.push("</g>");
  });
  const h = 86 + th + 28;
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
