import { chip, icon, lines, pop, shape, svg, textWidth, turning, txt, wrap } from "./kit";
import { DEFAULT_DECOR } from "./decor";
import { tileIcon, tileValue, TILE_META } from "./tiles";
import type { Config, Data, Divider, DividerShape, Icons, LinkButton, Palette, Repo, ShapeName, Social, Tile } from "./types";

export const W = 840;
export const CARD_SHAPES: ShapeName[] = ["cookie", "clover", "sunny", "flower"];

export const REPO_URL = "https://github.com/m-uvex/expressive-readme";
export const SITE_URL = "https://readme.muvex.dev/";
export const ORIGINAL_REPO_URL = "https://github.com/metawka/expressive-profile";

const ICON_RULES: [string[], string][] = [
  [["zip", "archive", "7-zip", "rar"], "folder_zip"],
  [["music", "audio", "spotify", "player", "sound"], "music_note"],
  [["dictat", "speech", "voice", "whisper", "mic"], "mic"],
  [["tracker", "screen time", "activity", "monitor", "stats"], "monitoring"],
  [["discord"], "brand:discord"],
  [["game", "minecraft", "mod "], "sports_esports"],
  [["site", "website", "web ", "landing", "portfolio"], "language"],
  [["launcher", "installer"], "deployed_code"],
  [["theme", "design", "ui kit", "palette"], "palette"],
  [["terminal", "cli", "shell", "dotfiles", "hyprland"], "terminal"],
];

export const LANG_ICONS: Record<string, string> = {
  Rust: "brand:rust",
  Python: "brand:python",
  TypeScript: "brand:typescript",
  JavaScript: "brand:javascript",
  "C#": "brand:dotnet",
  Java: "brand:openjdk",
  Go: "brand:go",
  Kotlin: "brand:kotlin",
  Swift: "brand:swift",
  "C++": "brand:cplusplus",
  Dart: "brand:dart",
  PHP: "brand:php",
  HTML: "brand:html5",
  CSS: "brand:css",
  Vue: "brand:vuedotjs",
  Svelte: "brand:svelte",
};

export const AUTO_ICONS = [...new Set([...ICON_RULES.map(([, n]) => n), ...Object.values(LANG_ICONS), "code"])];

export interface Ctx {
  c: Config;
  d: Data;
  p: Palette;
  i: Icons;
}

// An address left empty leads to the repository or the profile itself.
export function buttonUrl(c: Config, url: string) {
  return url || (c.mode === "repo" ? `https://github.com/${c.login}/${c.repoName}` : `https://github.com/${c.login}`);
}

// Hero
export function hero(ctx: Ctx, hc: Config["hero"], avatar: string | null) {
  const { c, p, i } = ctx;
  const x = 294;
  const room = W - x - 40;
  const name = hc.name || (c.mode === "repo" && c.repoName) || c.login;
  // A long name gets smaller first and then takes a second line. The header grows with its words.
  const size = Math.max(40, Math.min(68, room / Math.max(1, textWidth(name, 1, 700))));
  const names = wrap(name, size, room, 700);
  const greeting = wrap(hc.greeting, 22, room, 500);
  const sub = hc.subtitle.trim() ? wrap(hc.subtitle, 19, 430, 400) : [];
  const nameY = 156 + (greeting.length - 1) * 28;
  const subY = nameY + (names.length - 1) * size * 1.08 + 38;
  const chips: { x: number; y: number; n: number }[] = [];
  let cx = x;
  let low = 0; // the tallest chip of the row
  let cy = Math.max(subY + 42, subY + (sub.length - 1) * 26 + 16);
  hc.chips.forEach((item, n) => {
    const [, w, tall] = chip(i, p, 0, 0, item.label, { icon: item.icon, max: W - x - 24 });
    if (cx > x && cx + w > W - 24) {
      cx = x;
      cy += low + 8;
      low = 0;
    }
    low = Math.max(low, tall);
    chips.push({ x: cx, y: cy, n });
    cx += w + 8;
  });
  const h = Math.max(300, chips.length ? cy + low + 28 : subY + (sub.length - 1) * 26 + 40);
  const more = h - 300;

  const b = [`<clipPath id="card"><rect width="${W}" height="${h}" rx="32"/></clipPath>`];
  b.push(`<rect width="${W}" height="${h}" rx="32" fill="${p.surfaceContainer}"/>`);
  b.push('<g clip-path="url(#card)">');
  for (const item of hc.decor ?? DEFAULT_DECOR) {
    // Shapes in the lower half stay with the lower edge.
    const dy = item.y + (item.y > 150 ? more : item.y === 150 ? more / 2 : 0);
    const cls = item.motion && item.motion !== "none" ? item.motion : "";
    const rot = item.rot ? ` transform="rotate(${item.rot} ${item.x} ${dy})"` : "";
    const op = item.opacity != null && item.opacity < 1 ? ` opacity="${item.opacity}"` : "";
    b.push(turning(item.shape, item.x, dy, item.size, cls, p[item.tone ?? "primaryContainer"], op + rot));
  }
  b.push("</g>");

  const ax = 150;
  const ay = h / 2;
  const maskShape = hc.avatarShape;
  const haloShape = hc.haloShape ?? maskShape;
  const motion = hc.avatarMotion;
  const source = hc.avatarSource ?? "github";
  const image = source === "upload" ? hc.avatarImage || null : source === "github" ? avatar : null;
  const glyph = source === "icon" ? hc.avatarIcon || "person" : "person";
  // The outline of the picture and the shape behind it run on one clock, at one speed, so they never
  // drift apart. The picture itself stays upright.
  const turn = (back = false) =>
    motion === "none" || !c.motion ? "" : `<animateTransform attributeName="transform" type="rotate" from="${back ? 360 : 0} ${ax} ${ay}" to="${back ? 0 : 360} ${ax} ${ay}" begin="0s" dur="40s" repeatCount="indefinite"/>`;
  b.push(`<path d="${shape(haloShape, ax, ay, 112)}" fill="${p.primary}" opacity=".9">${turn(motion === "both")}</path>`);
  b.push(`<clipPath id="ava"><path d="${shape(maskShape, ax, ay, 98)}">${turn()}</path></clipPath>`);
  b.push(`<path d="${shape(maskShape, ax, ay, 102)}" fill="${p.surfaceContainer}">${turn()}</path>`);
  if (image) {
    b.push(`<g class="fade"><image href="${image}" x="${ax - 100}" y="${ay - 100}" width="200" height="200" clip-path="url(#ava)" preserveAspectRatio="xMidYMid slice"/></g>`);
  } else {
    b.push(`<path d="${shape(maskShape, ax, ay, 98)}" fill="${p.primaryContainer}">${turn()}</path>`);
    b.push(icon(i, glyph, ax - 44, ay - 44, 88, p.onPrimaryContainer));
  }

  b.push(lines(greeting, x, 92, 28, 22, p.onSurfaceVariant, { weight: 500, cls: "up", delay: 0.1 }));
  b.push(pop(lines(names, x - 3, nameY, size * 1.08, size, p.onSurface, { cls: "wght" }), 0.2, "up"));
  if (hc.typing && c.motion && sub.length) b.push(typing(sub, x, subY, p));
  else sub.forEach((line, n) => b.push(txt(x, subY + n * 26, line, 19, p.onSurfaceVariant, { cls: "up", delay: 0.35 + n * 0.08 })));
  for (const at of chips) {
    const item = hc.chips[at.n];
    b.push(chip(i, p, at.x, at.y, item.label, { icon: item.icon, delay: 0.6 + at.n * 0.1, style: "tonal", max: W - x - 24 })[0]);
  }
  return svg(W, h, b.join(""), `${hc.greeting} ${name}`, c.motion);
}

function typing(lines: string[], x: number, top: number, p: Palette): string {
  const t0 = 0.7;
  const step = 0.05;
  const chars = lines.map((l) => [...l]);
  const n = chars.reduce((a, l) => a + l.length, 0);
  const dur = t0 + n * step;
  const starts = chars.map((_, li) => chars.slice(0, li).reduce((a, l) => a + l.length, 0));
  const revealed = (li: number, k: number) => {
    const m = Math.max(0, Math.min(chars[li].length, k - starts[li]));
    return m ? textWidth(chars[li].slice(0, m).join(""), 19) + 2 : 0;
  };
  const ks = Array.from({ length: n + 1 }, (_, k) => k);
  const times = ["0", ...ks.map((k) => ((t0 + k * step) / dur).toFixed(4))].join(";");
  const smil = (attr: string, values: string[]) =>
    `<animate attributeName="${attr}" values="${values.join(";")}" keyTimes="${times}" calcMode="discrete" dur="${dur.toFixed(2)}s" fill="freeze"/>`;
  const out: string[] = [];
  lines.forEach((line, li) => {
    const y = top + li * 26;
    const full = textWidth(line, 19) + 4;
    const widths = ["0", ...ks.map((k) => revealed(li, k).toFixed(1))];
    out.push(`<clipPath id="tc${li}"><rect x="${x - 2}" y="${y - 22}" width="${full}" height="30">${smil("width", widths)}</rect></clipPath>`);
    out.push(`<g clip-path="url(#tc${li})">${txt(x, y, line, 19, p.onSurfaceVariant)}</g>`);
  });
  const last = lines.length - 1;
  const pos = (k: number) => {
    let li = chars.findIndex((_, i) => k <= starts[i] + chars[i].length);
    if (li < 0) li = last;
    return [x + revealed(li, k), top + li * 26];
  };
  const [fx, fy] = pos(n);
  const moves = [pos(0), ...ks.map(pos)].map(([cx, cy]) => `${(cx - fx).toFixed(1)} ${cy - fy}`);
  out.push(
    `<rect x="${fx.toFixed(1)}" y="${fy - 17}" width="2.5" height="22" rx="1.25" fill="${p.primary}">` +
      `<animateTransform attributeName="transform" type="translate" values="${moves.join(";")}" keyTimes="${times}" calcMode="discrete" dur="${dur.toFixed(2)}s" fill="freeze"/>` +
      `<animate attributeName="opacity" values="1;0" calcMode="discrete" dur="1s" begin="${dur.toFixed(2)}s" repeatCount="indefinite"/>` +
      `</rect>`,
  );
  return out.join("");
}

// The icon that suits a project best, going by its name, words and language.
export function pickIcon(repo: Repo) {
  const hay = ` ${repo.name} ${repo.text} ${repo.topics.join(" ")} `.toLowerCase().replace(/-/g, " ");
  for (const [keys, name] of ICON_RULES) if (keys.some((k) => hay.includes(k))) return name;
  return (repo.language && LANG_ICONS[repo.language]) || "code";
}

// One figure: a rounded tile with a shaped icon, the number and its label. The label may take several lines.
function statText(t: Tile, d: Data, w: number, size: number) {
  const value = tileValue(t, d);
  const vs = Math.max(17, Math.min(size, (w - 76) / Math.max(1, textWidth(value, 1, 700))));
  const values = wrap(value, vs, w - 76, 700);
  const ls = Math.max(12.5, Math.min(14, (w - 32) / Math.max(1, textWidth(t.label, 1, 500))));
  return { values, vs, labels: wrap(t.label, ls, w - 32, 500), ls };
}

export function statHeight(t: Tile, d: Data, w: number, size = 30) {
  const { values, vs, labels } = statText(t, d, w, size);
  return Math.ceil(96 + (values.length - 1) * vs * 1.15 + (labels.length - 1) * 18);
}

export function statTile(ctx: Ctx, t: Tile, n: number, x: number, y: number, w: number, h: number, size = 30) {
  const { p, i } = ctx;
  const meta = TILE_META[t.kind];
  const { values, vs, labels, ls } = statText(t, ctx.d, w, size);
  const mid = y + 34;
  return (
    `<g class="up" style="animation-delay:${(0.1 + n * 0.08).toFixed(2)}s">` +
    `<rect x="${x.toFixed(1)}" y="${y}" width="${w.toFixed(1)}" height="${h}" rx="24" fill="${p.surfaceContainerHigh}"/>` +
    `<path d="${shape(meta.shape, x + 34, mid, 18)}" fill="${p.primaryContainer}"/>` +
    icon(i, tileIcon(t), x + 24, mid - 10, 20, p.onPrimaryContainer) +
    lines(values, x + 62, mid + Math.min(12, vs * 0.4), vs * 1.15, vs, p.onSurface, { weight: 700 }) +
    lines(labels, x + 20, y + 78 + (values.length - 1) * vs * 1.15, 18, ls, p.onSurfaceVariant, { weight: 500 }) +
    "</g>"
  );
}

// Divider: a rule across the card, optionally with a label in the middle or at either end.
// Every end of the rule fades out, at the edges of the card and beside the label alike.
const RULE = 48;

function dividerRule(kind: DividerShape, x1: number, x2: number, y: number, p: Palette, motion: boolean, k: number) {
  const span = x2 - x1;
  if (span < 1) return "";
  const id = `dv${k}`;
  const fade = Math.min(0.5, 110 / span);
  const stop = (at: number, on: boolean) => `<stop offset="${at.toFixed(3)}" stop-color="#fff" stop-opacity="${on ? 1 : 0}"/>`;
  const box = `x="${x1.toFixed(1)}" y="0" width="${span.toFixed(1)}" height="${RULE}"`;
  const masked = (body: string) =>
    `<linearGradient id="${id}g" gradientUnits="userSpaceOnUse" x1="${x1.toFixed(1)}" x2="${x2.toFixed(1)}" y1="0" y2="0">${stop(0, false)}${stop(fade, true)}${stop(1 - fade, true)}${stop(1, false)}</linearGradient>` +
    `<mask id="${id}" maskUnits="userSpaceOnUse" ${box}><rect ${box} fill="url(#${id}g)"/></mask><g mask="url(#${id})">${body}</g>`;
  const run = (cls: string) => (motion ? ` class="${cls}"` : "");
  const line = (color: string, width: number, extra = "") => `<line x1="${x1.toFixed(1)}" x2="${x2.toFixed(1)}" y1="${y}" y2="${y}" stroke="${color}" stroke-width="${width}" stroke-linecap="round"${extra}/>`;

  if (kind === "wave") {
    // The wave slides sideways one period at a time.
    const pts: string[] = [];
    for (let x = x1; x <= x2 + 96; x += 4) pts.push(`${x.toFixed(1)} ${(y + 6 * Math.sin((2 * Math.PI * x) / 48)).toFixed(1)}`);
    return masked(`<path${run("wave")} d="M${pts.join(" L")}" fill="none" stroke="${p.primary}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>`);
  }
  if (kind === "zigzag") {
    const pts: string[] = [];
    for (let n = 0, x = x1; x <= x2 + 64; n++, x += 12) pts.push(`${x.toFixed(1)} ${y + (n % 2 ? 6 : -6)}`);
    return masked(`<path${run("zag")} d="M${pts.join(" L")}" fill="none" stroke="${p.primary}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>`);
  }
  if (kind === "line") {
    // A quiet track with a bright stretch travelling along it.
    const glow = motion ? `<rect class="glide" style="--far:${(span + 160).toFixed(0)}px" x="${(x1 - 160).toFixed(1)}" y="${y - 2}" width="160" height="4" rx="2" fill="${p.primary}"/>` : "";
    return masked(line(p.outlineVariant, 4) + glow);
  }
  if (kind === "fade") return masked(line(p.primary, 2));
  if (kind === "dashed") {
    // Long and short pills in turn, sliding along.
    const out: string[] = [];
    for (let x = x1 - 72; x < x2 + 72; x += 72) out.push(`<rect x="${x.toFixed(1)}" y="${y - 4}" width="36" height="8" rx="4" fill="${p.primary}"/><rect x="${(x + 48).toFixed(1)}" y="${y - 4}" width="8" height="8" rx="4" fill="${p.tertiary}"/>`);
    return masked(`<g${run("slide")}>${out.join("")}</g>`);
  }
  // Dots, or small shapes, that swell one after another.
  const small = kind === "dotted";
  const step = small ? 22 : 44;
  const count = Math.max(1, Math.floor((span - 12) / step));
  const from = x1 + (span - (count - 1) * step) / 2;
  const tones = [p.primary, p.tertiary, p.secondary];
  const out: string[] = [];
  for (let n = 0; n < count; n++) {
    const x = from + n * step;
    const body = small ? `<circle cx="${x.toFixed(1)}" cy="${y}" r="4" fill="${p.primary}"/>` : turning(CARD_SHAPES[n % CARD_SHAPES.length], x, y, 11, motion ? (n % 2 ? "spin-r" : "spin") : "", tones[n % 3]);
    out.push(motion ? `<g class="swell" style="animation-delay:${(n * (small ? 0.09 : 0.16) - 8).toFixed(2)}s">${body}</g>` : body);
  }
  return masked(out.join(""));
}

const DIVIDER_CSS =
  ".zag{animation:zag 1.2s linear infinite}.slide{animation:slide 3.6s linear infinite}.glide{animation:glide 5s cubic-bezier(.4,0,.4,1) infinite}" +
  ".swell{transform-box:fill-box;transform-origin:center;animation:swell 2.6s ease-in-out infinite}" +
  "@keyframes zag{to{transform:translateX(-24px)}}@keyframes slide{to{transform:translateX(-72px)}}@keyframes glide{to{transform:translateX(var(--far))}}" +
  "@keyframes swell{0%,60%,100%{transform:scale(.7);opacity:.55}30%{transform:scale(1.15);opacity:1}}";

// The words of a divider: how wide and tall they are, and how to draw them with their middle at 0,0.
function dividerLabel({ p, i }: Ctx, dv: Divider, motion: boolean): { w: number; h: number; body: string } | null {
  const text = dv.text.trim();
  const look = dv.look ?? "pill";
  if (!text) {
    if (!dv.icon) return null;
    const [bg, fg] = look === "solid" ? [p.primary, p.onPrimary] : [p.primaryContainer, p.onPrimaryContainer];
    if (look === "plain") return { w: 30, h: 30, body: icon(i, dv.icon, -13, -13, 26, p.primary) };
    if (look === "outline") return { w: 42, h: 42, body: `<circle r="20" fill="none" stroke="${p.outline}" stroke-width="1.5"/>${icon(i, dv.icon, -11, -11, 22, p.primary)}` };
    const r = look === "large" || look === "badge" ? 24 : 20;
    return { w: r * 2, h: r * 2, body: turning("cookie", 0, 0, r, motion ? "spin" : "", bg) + icon(i, dv.icon, -r * 0.55, -r * 0.55, r * 1.1, fg) };
  }
  const size = look === "large" ? 26 : look === "badge" ? 18 : 15;
  const weight = look === "large" ? 700 : look === "badge" ? 650 : 600;
  const lh = Math.round(size * 1.28);
  const rows = wrap(text, size, W * 0.62, weight);
  const tw = Math.max(...rows.map((r) => textWidth(r, size, weight)));
  const words = (x: number, fill: string) => lines(rows, x, -((rows.length - 1) * lh) / 2 + size * 0.35, lh, size, fill, { weight });
  const tall = rows.length * lh;
  if (look === "plain" || look === "large") {
    const is = look === "large" ? 28 : 20;
    const lead = dv.icon ? is + (look === "large" ? 12 : 8) : 0;
    const w = lead + tw;
    return { w, h: Math.max(tall, is), body: (dv.icon ? icon(i, dv.icon, -w / 2, -is / 2, is, p.primary) : "") + words(-w / 2 + lead, look === "large" ? p.onSurface : p.onSurfaceVariant) };
  }
  if (look === "badge") {
    // A turning shape with the words beside it.
    const w = 56 + tw;
    return { w, h: Math.max(44, tall), body: turning("cookie", -w / 2 + 22, 0, 22, motion ? "spin" : "", p.primaryContainer) + icon(i, dv.icon || "star", -w / 2 + 10, -12, 24, p.onPrimaryContainer) + words(-w / 2 + 56, p.onSurface) };
  }
  const w = tw + (dv.icon ? 64 : 36);
  const h = Math.max(40, tall + 20);
  const left = -w / 2;
  const [bg, fg, dot, mark] = look === "solid" ? [p.primary, p.onPrimary, p.onPrimary, p.primary] : look === "outline" ? ["none", p.onSurface, p.secondaryContainer, p.onSecondaryContainer] : [p.secondaryContainer, p.onSecondaryContainer, p.primary, p.onPrimary];
  return {
    w, h,
    body:
      `<rect x="${(left + 0.75).toFixed(1)}" y="${-h / 2 + 0.75}" width="${(w - 1.5).toFixed(1)}" height="${h - 1.5}" rx="20" fill="${bg}"${look === "outline" ? ` stroke="${p.outline}" stroke-width="1.5"` : ""}/>` +
      (dv.icon ? `<circle cx="${(left + 20).toFixed(1)}" cy="0" r="15" fill="${dot}"/>${icon(i, dv.icon, left + 11, -9, 18, mark)}` : "") +
      words(left + (dv.icon ? 46 : 18), fg),
  };
}

export function divider(ctx: Ctx, dv: Divider) {
  const { c, p } = ctx;
  const label = dividerLabel(ctx, dv, c.motion);
  const h = Math.max(RULE, Math.ceil((label?.h ?? 0) + 8));
  const mid = h / 2;
  const gap = 12;
  const lw = label?.w ?? 0;
  const at = dv.align === "left" ? 0 : dv.align === "right" ? W - lw : (W - lw) / 2;
  const segs: [number, number][] = label ? [[0, at - gap], [at + lw + gap, W]] : [[0, W]];
  const rules = segs.map(([a, z], k) => dividerRule(dv.shape, a, z, RULE / 2, p, c.motion, k)).join("");
  const body = `<g transform="translate(0 ${mid - RULE / 2})">${rules}</g>` + (label ? `<g transform="translate(${(at + lw / 2).toFixed(1)} ${mid})">${pop(label.body, 0.05)}</g>` : "");
  return svg(W, h, body, dv.text.trim() || "divider", c.motion, DIVIDER_CSS);
}

// Socials
function luminance(hex: string) {
  const [r, g, b] = [0, 2, 4].map((k) => parseInt(hex.slice(k, k + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function socialLabel(icons: Icons, item: Social) {
  if (item.icon.startsWith("brand:")) {
    const b = icons.brand[item.icon.slice(6)];
    if (b) return b.t;
  }
  try {
    return new URL(item.url).hostname.replace(/^www\./, "");
  } catch {
    return item.url;
  }
}

function socialColors(p: Palette, icons: Icons, item: Social, fill: Config["socials"]["fill"]) {
  if (fill === "brand") {
    const hex = item.icon.startsWith("brand:") ? icons.brand[item.icon.slice(6)]?.c : undefined;
    if (hex) return { bg: `#${hex}`, fg: luminance(hex) > 0.45 ? "#1b1b1f" : "#ffffff", stroke: "" };
    return { bg: p.primary, fg: p.onPrimary, stroke: "" };
  }
  if (fill === "filled") return { bg: p.primary, fg: p.onPrimary, stroke: "" };
  if (fill === "outlined") return { bg: "none", fg: p.onSurfaceVariant, stroke: p.outline };
  return { bg: p.secondaryContainer, fg: p.onSecondaryContainer, stroke: "" };
}

interface Piece {
  body: string;
  w: number;
  h: number;
  title: string;
}

function socialPiece({ p, i }: Ctx, st: Config["socials"], item: Social, n: number): Piece {
  const col = socialColors(p, i, item, st.fill);
  const stroke = col.stroke ? ` stroke="${col.stroke}" stroke-width="1.5"` : "";
  const delay = n * 0.06;
  if (st.variant === "chip") {
    const label = socialLabel(i, item);
    const h = 48;
    const w = 18 + 24 + 10 + textWidth(label, 16, 600) + 20;
    const rx = st.shape === "soft" ? 16 : 24;
    const body = pop(
      `<rect x="1" y="1" width="${(w - 2).toFixed(1)}" height="${h - 2}" rx="${rx}" fill="${col.bg}"${stroke}/>` +
        icon(i, item.icon, 18, 12, 24, col.fg) +
        txt(52, 30, label, 16, col.fg, { weight: 600 }),
      delay,
    );
    return { body, w, h, title: label };
  }
  const kind = st.shape ?? (n % 2 ? "cookie" : "cookie12");
  const body =
    `<path class="pop" style="animation-delay:${delay.toFixed(2)}s" d="${shape(kind, 28, 28, 25.5)}" fill="${col.bg}"${stroke}/>` +
    pop(icon(i, item.icon, 15, 15, 26, col.fg), delay + 0.05);
  return { body, w: 56, h: 56, title: item.url };
}

function buttonPiece({ p, i }: Ctx, btn: LinkButton, n: number): Piece {
  const size = 17;
  const iw = btn.icon ? 32 : 0;
  const label = wrap(btn.label, size, 640, 600);
  const h = 56 + (label.length - 1) * 22;
  const w = 56 + iw + Math.max(...label.map((l) => textWidth(l, size, 600)));
  const [bg, fg] = btn.style === "filled" ? [p.primary, p.onPrimary] : [p.secondaryContainer, p.onSecondaryContainer];
  let body = `<rect width="${w.toFixed(1)}" height="${h}" rx="28" fill="${bg}"/>`;
  if (btn.icon) body += icon(i, btn.icon, 28, (h - 22) / 2, 22, fg);
  body += lines(label, 28 + iw, h / 2 + 6 - (label.length - 1) * 11, 22, size, fg, { weight: 600 });
  return { body: pop(body, n * 0.08), w, h, title: btn.label };
}

// Rows
const PAD = 20;
const GAP = 8;
const CAP = 28;

export function rowFits(pieces: { w: number }[]) {
  return pieces.length > 0 && pieces.reduce((a, x) => a + x.w + GAP, 0) + CAP * 2 <= W;
}

function row(ctx: Ctx, prefix: string, pieces: Piece[], card: boolean) {
  const { c, p } = ctx;
  const files: Record<string, string> = {};
  if (!card || !rowFits(pieces)) {
    pieces.forEach((x, n) => (files[`${prefix}-${n + 1}`] = svg(x.w, x.h, x.body, x.title, c.motion)));
    return files;
  }
  const h = Math.max(...pieces.map((x) => x.h)) + PAD * 2;
  const cap = (W - pieces.reduce((a, x) => a + x.w + GAP, 0)) / 2;
  const bg = p.surfaceContainerLow;
  files[`${prefix}-l`] = svg(cap, h, `<rect width="${(cap + 40).toFixed(1)}" height="${h}" rx="32" fill="${bg}"/>`, "", c.motion);
  files[`${prefix}-r`] = svg(cap, h, `<rect x="-40" width="${(cap + 40).toFixed(1)}" height="${h}" rx="32" fill="${bg}"/>`, "", c.motion);
  pieces.forEach((x, n) => {
    const w = x.w + GAP;
    files[`${prefix}-${n + 1}`] = svg(w, h, `<rect width="${w + 1}" height="${h}" fill="${bg}"/><g transform="translate(${GAP / 2} ${(h - x.h) / 2})">${x.body}</g>`, x.title, c.motion);
  });
  return files;
}

export function socials(ctx: Ctx, st: Config["socials"], prefix = "social") {
  return row(ctx, prefix, st.items.map((s, n) => socialPiece(ctx, st, s, n)), !!st.card);
}

export function buttons(ctx: Ctx, bd: Config["buttons"], prefix = "button") {
  return row(ctx, prefix, bd.items.map((b, n) => buttonPiece(ctx, b, n)), !!bd.card);
}

export function credit({ p }: Ctx) {
  const label = "Made with Expressive Readme";
  const size = 12;
  const w = textWidth(label, size, 500) + 4;
  return svg(w, 18, txt(2, 13, label, size, p.onSurfaceVariant, { weight: 500, extra: ' opacity=".7"' }), label, false);
}
