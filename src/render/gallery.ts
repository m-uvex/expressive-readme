import type { Ctx } from "./blocks";
import { piece, VIEW, type Hot } from "./cut";
import { blank, rich, richHots, richLines, type Box, type Drawn } from "./frame";
import { esc, lines as rows, shape, textWidth, wrap } from "./kit";
import type { GalleryData, Shot } from "./types";

// Screenshots. The still layouts set the pictures side by side; the moving ones show them in turn.
// Pictures are defined once and placed with <use>, so showing one several times costs nothing.

type Picture = Shot & { image: string };

export const MOVING = ["carousel", "fade", "deck", "flow", "film", "reveal", "window"];

const EASE = "cubic-bezier(.3,0,.1,1)";
const HOLD = 3.4; // seconds a picture stays
const MOVE = 0.9; // seconds it takes to change
const STEP = HOLD + MOVE;
const PACE = 42; // how far the film strip runs in a second

const filmSize = (room: number) => {
  const h = room < 500 ? 170 : 250;
  return { w: Math.round(h * 1.55), h };
};

// Where a gallery goes on after a press, a while after it was drawn: which picture it starts with and how far
// into that picture's turn it is, which is the moment the change begins. One that holds still just shows the next.
export function galleryStep(s: GalleryData, seconds: number, half: boolean, motion: boolean): { start: number; phase: number } {
  const count = Math.max(1, s.items.filter((x) => x.image).length);
  if (!motion) return { start: ((s.start ?? 0) + 1) % count, phase: 0 };
  const film = s.layout === "film";
  const pitch = film ? (filmSize(half ? 364 : 784).w + 12) / PACE : STEP;
  const now = (s.start ?? 0) + Math.floor((seconds + (s.phase ?? 0) + (film ? 0 : MOVE)) / pitch);
  const at = (v: number) => ((v % count) + count) % count;
  return film ? { start: at(now + 1), phase: 0 } : { start: at(now), phase: HOLD };
}

const rect = (x: number, y: number, w: number, h: number, r: number, fill: string, extra = "") => `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${w.toFixed(1)}" height="${h.toFixed(1)}" rx="${r}" fill="${fill}"${extra}/>`;
const num = (v: number) => +v.toFixed(3);

// A turn: which share of the whole round a moment in it is.
interface Turn {
  round: number;
  pct: (seconds: number) => string;
  delay: (start: number) => string; // starts partway through, so the first frame is already the right one
}

const turnOf = (count: number, phase: number): Turn => {
  const round = count * STEP;
  return {
    round,
    pct: (s) => `${num((100 * Math.max(0, Math.min(round, s))) / round)}%`,
    delay: (start) => `animation-delay:${num((start > 0 ? start - round : start) - phase)}s!important`,
  };
};

const flowWidth = (room: number) => Math.round(room * (room < 500 ? 0.74 : 0.66));
const peekWidth = (room: number) => (room < 500 ? 52 : 120);

export function gallerySection(ctx: Ctx, s: GalleryData, box: Box): Drawn {
  const { c, p } = ctx;
  const { w: room, uid } = box;
  // Paths are swapped for pictures before rendering; one that is not in the repository is skipped.
  const given = s.items.filter((x): x is Picture => !!x.image);
  if (!given.length) return blank(ctx, box);
  const first = MOVING.includes(s.layout) ? (s.start ?? 0) % given.length : 0;
  const items = [...given.slice(first), ...given.slice(0, first)];
  const phase = s.phase ?? 0;
  const b: string[] = [];
  const hot: Hot[] = [];
  // Stepping draws the card anew, which must not play its entrance again.
  let css = s.start === undefined ? "" : ".up,.pop,.fade,.grow,.wght{animation:none!important}";
  let y = 0;
  if (s.caption.trim()) {
    const cap = richLines(s.caption, 15, room);
    b.push(piece(0, y, room, cap.length * 21, rich(cap, 0, 13, 15, 21, p.onSurfaceVariant, p)));
    hot.push(...richHots(cap, 0, 13, 15, 21));
    y += cap.length * 21 + 12;
  }
  const place = s.captionOff ? "off" : s.captionAt ?? "over";
  const under = place === "under" || place === "center";
  const LH = 20;
  // Room for the longest caption under pictures of this width.
  const belowOf = (w: number) => (under && items.some((x) => x.caption.trim()) ? 34 + (Math.max(...items.map((x) => wrap(x.caption, 15, w - 8, 600).length)) - 1) * LH : 0);
  // The words that belong to a picture of this size at 0,0.
  const words = (text: string, w: number, h: number, inset = 12) => {
    if (!text.trim() || place === "off") return "";
    if (place === "under") return rows(wrap(text, 15, w - 8, 600), 4, h + 24, LH, 15, p.onSurfaceVariant, { weight: 600 });
    if (place === "center") return rows(wrap(text, 15, w - 8, 600), w / 2, h + 24, LH, 15, p.onSurfaceVariant, { weight: 600, anchor: "middle" });
    const t = wrap(text, 15, w - inset * 2 - 28, 600);
    const tw = Math.max(...t.map((l) => textWidth(l, 15, 600))) + 28;
    const th = 34 + (t.length - 1) * LH;
    const ty = place === "top" ? inset : h - inset - th;
    return rect(inset, ty, tw, th, 17, p.surfaceContainer) + rows(t, inset + 14, ty + 22, LH, 15, p.onSurface, { weight: 600 });
  };
  const ratio = s.fit === "contain" ? "xMidYMid meet" : "xMidYMid slice";
  // Each picture says which one it is, for the page that shows them one by one.
  const img = (shot: Picture, x: number, iy: number, w: number, h: number, inner = "") =>
    `<image data-n="${given.indexOf(shot)}" data-c="${esc(shot.caption)}" href="${esc(shot.image)}" x="${x.toFixed(1)}" y="${iy}" width="${w.toFixed(1)}" height="${h}" preserveAspectRatio="${ratio}">${inner}</image>`;
  const id = (name: string) => `${name}${uid}`;
  // One definition per picture: rounded, on its own ground, at 0,0.
  const define = (list: Picture[], w: number, h: number, r: number) =>
    `<defs><clipPath id="${id("r")}">${rect(0, 0, w, h, r, "#000")}</clipPath>${list
      .map((shot, k) => `<g id="${id("p")}-${k}" clip-path="url(#${id("r")})">${rect(0, 0, w, h, r, p.surfaceContainerHigh)}${img(shot, 0, 0, w, h)}</g>`)
      .join("")}</defs>`;
  const use = (k: number) => `<use href="#${id("p")}-${k % items.length}"/>`;
  const at = (x: number, iy: number, body: string) => `<g transform="translate(${num(x)} ${num(iy)})">${body}</g>`;
  const turning = (cls: string, start: number, t: Turn, body: string) => `<g class="${id(cls)}" style="${t.delay(start)}">${body}</g>`;
  const rule = (cls: string, seconds: number, frames: string, ease = EASE) => {
    const run = `${id(cls)} ${num(seconds)}s ${ease} infinite`;
    const still = `.${id(cls)}{animation:${run} paused!important}`;
    css += `@keyframes ${id(cls)}{${frames}}.${id(cls)}{transform-origin:0 0;animation:${run}}${c.motion ? `@media (prefers-reduced-motion:reduce){${still}}` : still}`;
  };

  // Without motion the same drawing is held at its first moment, so the viewer page can still turn it.
  const moving = items.length > 1;
  const begin = c.motion ? `${num(-phase)}s` : "indefinite";
  const height = room >= 700 ? 390 : Math.round(room * 0.62);
  const layout = s.layout;
  // The drawing with the dots under it. What the viewer page needs to turn it is written on the drawing.
  const done = (body: string, h: number, step = STEP, move = MOVE, loop = items.length * STEP): Drawn => {
    // One link for a picture that keeps changing: the first address given. Without one it leads to the next picture.
    const url = given.find((x) => x.url?.trim())?.url?.trim();
    const many = given.length > 1;
    const size = 8;
    const all = many ? h + 16 + size : h;
    if (url || many) hot.push({ x: 0, y, w: room, h: all, url: url ?? `${VIEW}${uid}`, alt: items[0].caption || "screenshots", pic: uid, ...(many ? { step: true } : {}) });
    // The picture never leaves its box, so it needs none of the room a piece is given to move in.
    const facts = { step: num(step), move: num(move), tail: layout === "reveal" ? 1.1 : 0, loop: num(loop), film: layout === "film", auto: c.motion, bg: p.surface, text: p.onSurface, main: p.primary, onMain: p.onPrimary, soft: p.secondaryContainer, onSoft: p.onSecondaryContainer };
    b.push(piece(0, y + 14, room, h - 28, many ? `<g data-gallery="${uid}" data-view="${esc(JSON.stringify(facts))}">${at(0, y, body)}</g>` : at(0, y, body)));
    if (!many) return { body: b.join(""), h: y + h, hot, css };
    const top = y + h + 16;
    const mid = top + size / 2;
    const dot = 8;
    const wide = 24;
    const long = (items.length - 1) * (dot + 6) + wide;
    const x0 = (room - long) / 2;
    const seen = Array.from({ length: items.length + 1 }, (_, n) => n);
    const total = items.length * step;
    const keys = seen.flatMap((n) => (n < items.length ? [n * step, (n + 1) * step - move] : [n * step])).map((v) => (v / total).toFixed(4));
    const run = (attr: string, of: (n: number) => number) =>
      moving ? `<animate attributeName="${attr}" values="${seen.flatMap((n) => (n < items.length ? [of(n), of(n)] : [of(n)])).join(";")}" keyTimes="${keys.join(";")}" keySplines="${keys.slice(1).map(() => "0.3 0 0.1 1").join(";")}" calcMode="spline" dur="${num(total)}s" begin="${begin}" repeatCount="indefinite"/>` : "";
    b.push(piece(x0, top, long, size, items.map((_, k) => {
      const place = (k + first) % items.length;
      const active = (n: number) => (n + first) % items.length;
      const x = (n: number) => num(x0 + place * (dot + 6) + (place > active(n) ? wide - dot : 0));
      const w = (n: number) => (place === active(n) ? wide : dot);
      return `<rect x="${x(0)}" y="${mid - dot / 2}" width="${w(0)}" height="${dot}" rx="${dot / 2}" fill="${p.primary}" opacity=".85">${run("x", x)}${run("width", w)}</rect>`;
    }).join("")));
    return { body: b.join(""), h: top + size, hot, css };
  };
  // Words under a picture that changes: each shows while its picture is the one in front.
  const captions = (w: number, h: number, t: Turn, x = 0) => {
    if (place === "off") return "";
    rule("cap", t.round, `0%,${t.pct(HOLD)}{opacity:1}${t.pct(HOLD + MOVE / 2)},${t.pct(t.round - MOVE / 2)}{opacity:0}100%{opacity:1}`, "linear");
    return at(x, 0, items.map((shot, k) => turning("cap", k * STEP, t, words(shot.caption, w, h, 16))).join(""));
  };

  if (layout === "grid" || layout === "wide" || layout === "phones") {
    const gap = 12;
    const cols = layout === "wide" ? 1 : Math.min(items.length, layout === "phones" ? (room < 500 ? 2 : 4) : room < 500 ? 1 : 2);
    const w = layout === "phones" ? Math.min(230, (room - gap * (cols - 1)) / cols) : (room - gap * (cols - 1)) / cols;
    const h = Math.round(w * (layout === "phones" ? 2 : layout === "wide" ? 0.56 : 0.625));
    const below = belowOf(w);
    const count = Math.ceil(items.length / cols);
    items.forEach((shot, n) => {
      const r = Math.floor(n / cols);
      const inRow = r === count - 1 ? items.length - r * cols : cols;
      const off = layout === "phones" ? (room - inRow * w - (inRow - 1) * gap) / 2 : 0;
      const x = off + (n % cols) * (w + gap);
      const gy = y + r * (h + gap + below);
      const body = `<clipPath id="g${uid}${n}">${rect(0, 0, w, h, 24, "#000")}</clipPath>` + rect(0, 0, w, h, 24, p.surfaceContainerHigh) + `<g clip-path="url(#g${uid}${n})">${img(shot, 0, 0, w, h)}</g>` + words(shot.caption, w, h);
      b.push(piece(x, gy, w, h + below, at(x, gy, `<g class="up" style="animation-delay:${(0.12 + n * 0.08).toFixed(2)}s">${body}</g>`)));
      if (shot.url?.trim()) hot.push({ x, y: gy, w, h: h + below, url: shot.url.trim(), alt: shot.caption || "screenshot" });
    });
    return { body: b.join(""), h: y + count * (h + gap + below) - gap, hot };
  }

  const t = turnOf(items.length, phase);
  const below = belowOf(layout === "flow" ? flowWidth(room) : layout === "film" ? filmSize(room).w : layout === "carousel" && items.length > 1 ? room - peekWidth(room) - 8 : room);

  if (layout === "fade") {
    const defs = define(items, room, height, 28);
    if (!moving) return done(defs + use(0) + words(items[0].caption, room, height, 16), height + below);
    // The next picture comes in over the last one, which leaves only once it is covered.
    rule("fade", t.round, `0%{opacity:0;transform:none}${t.pct(MOVE)}{opacity:1}${t.pct(STEP + MOVE)}{opacity:1}${t.pct(STEP + MOVE * 1.6)}{opacity:0;transform:translate(${num(room * -0.04)}px,${num(height * -0.04)}px) scale(1.08)}100%{opacity:0;transform:translate(${num(room * -0.04)}px,${num(height * -0.04)}px) scale(1.08)}`, "linear");
    const layers = items.map((_, k) => turning("fade", k * STEP - MOVE, t, use(k))).join("");
    return done(`${defs}<g clip-path="url(#${id("r")})">${rect(0, 0, room, height, 28, p.surfaceContainerHigh)}${layers}</g>${captions(room, height, t)}`, height + below);
  }

  if (layout === "deck") {
    const lift = Math.min(3, items.length) * 14 - 14;
    const defs = define(items, room, height, 28);
    // Front, second and third place: further back is higher and smaller.
    const spot = (n: number) => {
      const k = 1 - n * 0.06;
      return `translate(${num((room * (1 - k)) / 2)}px,${num(lift - n * 14)}px) scale(${k})`;
    };
    const depth = Math.min(3, items.length);
    const dim = [1, 0.75, 0.5];
    const out: string[] = [];
    for (let n = depth - 1; n >= 0; n--) {
      if (moving) {
        const leave = n ? `opacity:${dim[n - 1]};transform:${spot(n - 1)}` : `opacity:0;transform:translate(${num(room * 0.55)}px,${num(lift + 10)}px) rotate(9deg)`;
        const enter = n === depth - 1 && n ? `0%{opacity:0;transform:${spot(n)}}${t.pct(MOVE)}` : "0%";
        rule(`deck${n}`, t.round, `${enter},${t.pct(HOLD)}{opacity:${dim[n]};transform:${spot(n)}}${t.pct(STEP)}{${leave}}${t.pct(STEP + 0.01)},100%{opacity:0;transform:${spot(n)}}`);
      }
      items.forEach((shot, k) => {
        const start = ((k - n + items.length) % items.length) * STEP;
        const body = use(k) + (n || below ? "" : words(shot.caption, room, height, 16));
        if (moving) out.push(turning(`deck${n}`, start, t, body));
        else if (k === n) out.push(`<g opacity="${dim[n]}" style="transform:${spot(n)}">${body}</g>`);
      });
    }
    const foot = !below ? "" : at(0, lift, moving ? captions(room, height, t) : words(items[0].caption, room, height));
    return done(defs + `<clipPath id="${id("d")}"><rect width="${room}" height="${height + lift + below}"/></clipPath><g clip-path="url(#${id("d")})">${out.join("")}${foot}</g>`, height + lift + below);
  }

  if (layout === "flow") {
    const w = flowWidth(room);
    const h = Math.round(height * 0.92);
    const defs = define(items, w, h, 28);
    const mid = (room - w) / 2;
    const small = 0.8;
    const top = (h * (1 - small)) / 2;
    const spots = {
      mid: `translate(${num(mid)}px,0px) scale(1)`,
      left: `translate(${num(mid - 16 - w * small)}px,${num(top)}px) scale(${small})`,
      right: `translate(${num(mid + w + 16)}px,${num(top)}px) scale(${small})`,
      offLeft: `translate(${num(mid - 32 - w * small * 2)}px,${num(top)}px) scale(${small})`,
      offRight: `translate(${num(mid + w + 32 + w * small)}px,${num(top)}px) scale(${small})`,
    };
    // Room for a picture to go round behind the edges takes at least four places.
    const count = Math.max(items.length < 4 ? items.length * 2 : items.length, 4);
    const round = turnOf(count, phase);
    // The pictures at the sides fade out towards the edges of the card.
    const stop = (at: number, on: number) => `<stop offset="${num(at)}" stop-color="#fff" stop-opacity="${on}"/>`;
    const frame = (body: string) =>
      `<linearGradient id="${id("e")}">${stop(0, 0)}${stop((mid - 10) / room, 0.9)}${stop(mid / room, 1)}${stop(1 - mid / room, 1)}${stop(1 - (mid - 10) / room, 0.9)}${stop(1, 0)}</linearGradient>` +
      `<mask id="${id("d")}" maskUnits="userSpaceOnUse" x="0" y="0" width="${room}" height="${h + below}"><rect width="${room}" height="${h + below}" fill="url(#${id("e")})"/></mask><g mask="url(#${id("d")})">${body}</g>`;
    if (!moving) {
      const still = [use(0), use(1), use(2)];
      const shown = items.length === 1 ? [`<g style="transform:${spots.mid}">${still[0]}</g>`] : [`<g opacity=".5" style="transform:${spots.left}">${use(items.length - 1)}</g>`, `<g opacity=".5" style="transform:${spots.right}">${still[1]}</g>`, `<g style="transform:${spots.mid}">${still[0]}</g>`];
      return done(defs + frame(shown.join("") + at(mid, 0, words(items[0].caption, w, h, 16))), h + below);
    }
    rule("flow", round.round, `0%,${round.pct(HOLD)}{opacity:1;transform:${spots.mid}}${round.pct(STEP)},${round.pct(STEP + HOLD)}{opacity:.5;transform:${spots.left}}${round.pct(STEP * 2)}{opacity:.5;transform:${spots.offLeft}}${round.pct(STEP * 2 + 0.01)},${round.pct(round.round - STEP - MOVE)}{opacity:.5;transform:${spots.offRight}}${round.pct(round.round - STEP)},${round.pct(round.round - MOVE)}{opacity:.5;transform:${spots.right}}100%{opacity:1;transform:${spots.mid}}`);
    const list = Array.from({ length: count }, (_, k) => turning("flow", k * STEP, round, use(k))).join("");
    return done(defs + frame(list + captions(w, h, t, mid)), h + below, STEP, MOVE, round.round);
  }

  if (layout === "film") {
    const { w, h } = filmSize(room);
    const gap = 12;
    const defs = define(items, w, h, 22);
    const one = items.length * (w + gap);
    const copies = Math.ceil(room / one) + 1;
    const cells = Array.from({ length: moving ? copies * items.length : items.length }, (_, k) => at(k * (w + gap), 0, use(k) + words(items[k % items.length].caption, w, h))).join("");
    if (moving) rule("film", one / PACE, `to{transform:translateX(${-one}px)}`, "linear");
    return done(`${defs}<clipPath id="${id("d")}">${rect(0, 0, room, h, 22, "#000")}<rect y="${h - 22}" width="${room}" height="${below + 22}"/></clipPath><g clip-path="url(#${id("d")})">${moving ? `<g class="${id("film")}">${cells}</g>` : cells}</g>`, h + below, (w + gap) / PACE, (w + gap) / PACE / 2, one / PACE);
  }

  if (layout === "reveal") {
    const defs = define(items, room, height, 28);
    if (!moving) return done(defs + use(0) + words(items[0].caption, room, height, 16), height + below);
    const m = items.length;
    const reach = Math.hypot(room, height) * 0.62;
    const shapes = (["cookie", "clover", "flower", "sunny"] as const).map((k) => shape(k, 0, 0, reach));
    const slot = (k: number, first: number) => `<animate attributeName="visibility" values="${Array.from({ length: m }, (_, n) => (n === (k + first) % m ? "visible" : "hidden")).join(";")}" calcMode="discrete" dur="${num(t.round)}s" begin="${begin}" repeatCount="indefinite"/>`;
    const grow = `<animateTransform attributeName="transform" type="scale" values="0.001;1.15;1.15" keyTimes="0;${num(1.1 / STEP)};1" keySplines=".3 0 .1 1;0 0 1 1" calcMode="spline" dur="${num(STEP)}s" begin="${begin}" repeatCount="indefinite"/>`;
    const turn = `<animateTransform attributeName="transform" type="rotate" values="-50;0;0" keyTimes="0;${num(1.1 / STEP)};1" keySplines=".2 0 0 1;0 0 1 1" calcMode="spline" dur="${num(STEP)}s" begin="${begin}" repeatCount="indefinite" additive="sum"/>`;
    // The picture before lies still underneath while the next one opens through a growing shape.
    const under = items.map((_, k) => `<g visibility="${k === m - 1 ? "visible" : "hidden"}">${slot(k, 1)}${use(k)}</g>`).join("");
    const over = items.map((_, k) => `<g visibility="${k ? "hidden" : "visible"}">${slot(k, 0)}<clipPath id="${id("s")}-${k}"><path d="${shapes[k % shapes.length]}" transform="scale(1.15)">${grow}${turn}</path></clipPath><g transform="translate(${num(room / 2)} ${num(height / 2)})"><g clip-path="url(#${id("s")}-${k})"><g transform="translate(${num(-room / 2)} ${num(-height / 2)})">${use(k)}</g></g></g></g>`).join("");
    return done(`${defs}<g clip-path="url(#${id("r")})">${under}${over}</g>${captions(room, height, t)}`, height + below);
  }

  if (layout === "window") {
    // The address bar is where the words sit, unless they go under the window.
    const long = Math.min(room - 180, 380);
    const names = items.map((shot) => wrap(shot.caption, 14, long - 28, 500));
    const inBar = place !== "off" && !below;
    const more = inBar ? (Math.max(...names.map((n) => n.length)) - 1) * 18 : 0;
    const bar = 46 + more;
    const h = height - bar;
    const defs = `<defs><clipPath id="${id("r")}"><rect width="${room}" height="${h}"/></clipPath>${items.map((shot, k) => `<g id="${id("p")}-${k}">${img(shot, 0, 0, room, h)}</g>`).join("")}</defs>`;
    if (moving) rule("page", t.round, `0%,${t.pct(HOLD)}{transform:none}${t.pct(STEP)}{transform:translateY(${-h}px)}${t.pct(STEP + 0.01)},${t.pct(t.round - MOVE)}{transform:translateY(${h}px)}100%{transform:none}`);
    const pages = moving ? items.map((_, k) => turning("page", k * STEP, t, use(k))).join("") : use(0);
    const dots = [p.primary, p.tertiary, p.secondary].map((col, n) => `<circle cx="${26 + n * 20}" cy="${bar / 2}" r="6" fill="${col}"/>`).join("");
    const bx = (room - long) / 2;
    const name = (k: number) => rows(names[k], room / 2, bar / 2 + 5 - (names[k].length - 1) * 9, 18, 14, p.onSurfaceVariant, { weight: 500, anchor: "middle" });
    let label = "";
    if (inBar) {
      if (moving) rule("tab", t.round, `0%,${t.pct(HOLD)}{opacity:1}${t.pct(HOLD + MOVE / 2)},${t.pct(t.round - MOVE / 2)}{opacity:0}100%{opacity:1}`, "linear");
      label = moving ? items.map((_, k) => turning("tab", k * STEP, t, name(k))).join("") : name(0);
    }
    const foot = !below ? "" : moving ? captions(room, height, t) : words(items[0].caption, room, height);
    return done(
      `<clipPath id="${id("d")}">${rect(0, 0, room, height, 24, "#000")}</clipPath>${defs}<g clip-path="url(#${id("d")})">${rect(0, 0, room, height, 0, p.surfaceContainerHighest)}${rect(bx, 9, long, 28 + more, 14, p.surfaceContainerLow)}${dots}${label}` +
        `<g transform="translate(0 ${bar})"><g clip-path="url(#${id("r")})">${rect(0, 0, room, h, 0, p.surfaceContainerHigh)}${pages}</g></g></g>${foot}`,
      height + below,
    );
  }

  return carousel();

  // One large picture and a peek of the next. Each step the large one folds away to the left,
  // the peek grows into its place and another slides in from the right.
  function carousel(): Drawn {
    const out: string[] = [];
    const gap = 8;
    const small = items.length > 1 ? peekWidth(room) : 0;
    const large = room - small - (small ? gap : 0);
    const big: [number, number] = [0, large];
    const peek: [number, number] = [large + gap, small];
    const gone: [number, number] = [0, 0];
    const waiting: [number, number] = [room, 0];
    // Four places are needed so a picture can return to the right without crossing the others.
    const list = [...items];
    while (items.length > 1 && list.length < 4) list.push(...items);
    const m = list.length;
    const hold = HOLD;
    const move = MOVE;
    const dur = m * (hold + move);
    const spot = (k: number, step: number) => {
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
      `<animate attributeName="${attr}" values="${values.join(";")}" keyTimes="${times.map((v) => v.toFixed(4)).join(";")}" keySplines="${splines}" calcMode="spline" dur="${num(dur)}s" begin="${begin}" repeatCount="indefinite"/>`;
    const notes: string[] = [];
    list.forEach((shot, k) => {
      const [x, w] = spot(k, 0);
      const run = moving ? anim("x", steps.map((n) => spot(k, n)[0])) + anim("width", steps.map((n) => spot(k, n)[1])) : "";
      out.push(`<clipPath id="c${uid}${k}"><rect x="${x}" y="0" width="${w}" height="${height}" rx="28">${run}</rect></clipPath>`);
      out.push(`<g clip-path="url(#c${uid}${k})">${img(shot, x, 0, w, height, run)}`);
      // The caption shows only while the picture is the large one.
      const show = moving ? `<animate attributeName="opacity" values="${steps.map((n) => (spot(k, n) === big ? 1 : 0)).join(";")}" keyTimes="${times.map((v) => v.toFixed(4)).join(";")}" dur="${num(dur)}s" begin="${begin}" repeatCount="indefinite"/>` : "";
      const note = `<g opacity="${spot(k, 0) === big ? 1 : 0}">${show}${words(shot.caption, large, height, 16)}</g>`;
      out.push(below ? "</g>" : `${note}</g>`);
      if (below) notes.push(note);
    });
    out.push(...notes);
    return done(out.join(""), height + below, STEP, MOVE, dur);
  }
}
