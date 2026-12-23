// A picture in a README is one link at most. A card with several links is therefore cut into tiles that
// sit edge to edge: every tile is the same drawing seen through its own window, so together they look whole.

// A clickable area of a drawing.
export interface Hot {
  x: number;
  y: number;
  w: number;
  h: number;
  url: string;
  alt: string;
  copy?: string; // the text a copy button carries
  step?: boolean; // shows the next picture of a gallery
  pic?: string; // the pictures of the gallery with this name
}

export interface Tile {
  x: number;
  y: number;
  w: number;
  h: number;
  url?: string;
  alt?: string;
}

// The part of a card that is not a link of its own can still link somewhere as a whole.
export interface Zone {
  x: number;
  w: number;
  url?: string;
  alt?: string;
}

// A strip shorter than a line of text leaves a gap under it, and on a phone every strip shrinks. The tallest
// of these that keeps every link apart is used: the first holds on the narrowest phones, the last on most.
const LOWS = [68, 60, 54];
const NEAR = 24;
const EDGE = 32;

const overlap = (a: number, b: number, c: number, d: number) => Math.min(b, d) - Math.max(a, c);

// Horizontal cuts: around every row of links, never closer together than a strip may be low.
function stripsOf(h: number, hots: Hot[], LOW: number): number[] {
  const grown = hots.map((x) => {
    const add = Math.max(0, LOW - x.h) / 2;
    const top = Math.max(0, Math.min(h - LOW, x.y - add));
    return [top, Math.min(h, Math.max(top + LOW, x.y + x.h + add))];
  });
  const cuts = [0, ...grown.flat(), h].map((v) => Math.round(v)).sort((a, b) => a - b).filter((v, n, all) => !n || v !== all[n - 1]);
  while (cuts.length > 2) {
    const sizes = cuts.slice(1).map((v, n) => v - cuts[n]);
    const low = sizes.indexOf(Math.min(...sizes));
    if (sizes[low] >= LOW) break;
    // A gap between two rows is shared; anything else joins its smaller neighbour.
    const above = low > 0 ? sizes[low - 1] : Infinity;
    const below = low < sizes.length - 1 ? sizes[low + 1] : Infinity;
    if (sizes[low] <= NEAR && above < Infinity && below < Infinity) cuts.splice(low, 2, Math.round((cuts[low] + cuts[low + 1]) / 2));
    else cuts.splice(above <= below ? low : low + 1, 1);
  }
  return cuts;
}

const inside = (x: Hot, top: number, bottom: number) => overlap(top, bottom, x.y, x.y + x.h) >= Math.min(bottom - top, x.h) / 2;

function strips(h: number, hots: Hot[]): number[] {
  const tries = LOWS.map((low) => stripsOf(h, hots, low));
  // Two links above each other in one strip would have to share it.
  const clash = (ys: number[]) => ys.slice(1).some((y, n) => {
    const here = hots.filter((x) => inside(x, ys[n], y));
    return here.some((a, k) => here.slice(k + 1).some((b) => overlap(a.x, a.x + a.w, b.x, b.x + b.w) > 0));
  });
  return tries.find((ys) => !clash(ys)) ?? tries[tries.length - 1];
}

export function cutTiles(w: number, h: number, hots: Hot[], zones: Zone[]): Tile[] {
  const ys = strips(h, hots);
  const out: Tile[] = [];
  for (let n = 1; n < ys.length; n++) {
    const y = ys[n - 1];
    const sh = ys[n] - y;
    const here = hots
      .filter((x) => inside(x, y, y + sh))
      .sort((a, b) => a.x - b.x)
      .map((x) => ({ from: x.x, to: x.x + x.w, hot: x }));
    here.forEach((x, k) => {
      const next = here[k + 1];
      if (!k && x.from < EDGE) x.from = 0;
      if (!next) {
        if (w - x.to < EDGE) x.to = w;
        return;
      }
      if (next.from - x.to < NEAR) x.to = next.from = Math.max(x.from + 1, (x.to + next.from) / 2);
    });
    const tile = (from: number, to: number, url?: string, alt?: string) => {
      const a = Math.round(from);
      const b = Math.round(to);
      if (b > a) out.push({ x: a, y, w: b - a, h: sh, url, alt });
    };
    const rest = (from: number, to: number) => {
      if (zones.every((z) => z.url === zones[0].url)) return tile(from, to, zones[0]?.url, zones[0]?.url && zones[0].alt);
      let at = from;
      zones.forEach((z, k) => {
        const end = k === zones.length - 1 ? to : Math.min(to, z.x + z.w);
        if (end > at) tile(at, end, z.url, z.url && z.alt);
        at = Math.max(at, end);
      });
    };
    let at = 0;
    for (const x of here) {
      rest(at, x.from);
      tile(x.from, x.to, x.hot.url, x.hot.alt);
      at = x.to;
    }
    rest(at, w);
  }
  return out;
}

// Marks a piece of a drawing with the box it covers, so a tile can leave out what it does not show.
export const piece = (x: number, y: number, w: number, h: number, body: string) => `<!--@${Math.floor(x)} ${Math.floor(y)} ${Math.ceil(w)} ${Math.ceil(h)}-->${body}<!--/@-->`;

const MARK = /<!--@(-?\d+) (-?\d+) (\d+) (\d+)-->/g;

export const shiftPieces = (body: string, dx: number, dy: number) =>
  body.replace(MARK, (_, x, y, w, h) => `<!--@${Math.floor(Number(x) + dx)} ${Math.floor(Number(y) + dy)} ${Number(w) + 1} ${Number(h) + 1}-->`);

export const plainPieces = (body: string) => body.replace(MARK, "").replace(/<!--\/@-->/g, "");

// Pieces rise a little as they appear, so the box is tested with some room around it.
const ROOM = 16;

export const onlyPieces = (body: string, t: Tile) =>
  body.replace(/<!--@(-?\d+) (-?\d+) (\d+) (\d+)-->([\s\S]*?)<!--\/@-->/g, (_, x, y, w, h, inner) =>
    overlap(t.x, t.x + t.w, Number(x) - 4, Number(x) + Number(w) + 4) > 0 && overlap(t.y, t.y + t.h, Number(y) - ROOM, Number(y) + Number(h) + ROOM) > 0 ? inner : "");

// A README picture cannot change on a click, so a gallery leads to a page that leafs through it.
// The page shows the card itself and turns it. Which file that is shows only once the card is cut.
export const VIEW = "view:";
export const viewUrl = (site: string, file: string, uid: string) => `${site}view.html#${encodeURIComponent(uid)}&${encodeURIComponent(file)}`;

// The address of the page that puts a text on the clipboard. The text sits behind the #, so it never reaches a server.
export const copyUrl = (site: string, text: string) => `${site}copy.html#${encodeURIComponent(text)}`;
