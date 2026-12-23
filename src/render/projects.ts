import { CARD_SHAPES, pickIcon, type Ctx } from "./blocks";
import { piece, type Hot } from "./cut";
import { blank, type Box, type Drawn } from "./frame";
import { chip, icon, lines, pop, shape, textWidth, turning, txt, wrap } from "./kit";
import { fmt } from "./tiles";
import type { CustomRepo, Data, ProjectsData, Repo } from "./types";

// Projects: the repositories of a profile, picked by hand or taken from the account.

export const PROJECTS_MOST = 12;

// "owner/name" of a GitHub address in lower case, or null for an address anywhere else.
export function githubKey(url: string): string | null {
  const m = /^https?:\/\/(?:www\.)?github\.com\/([\w-]+)\/([\w.-]+?)(?:\.git)?\/?(?:[?#].*)?$/i.exec(url.trim());
  return m && `${m[1]}/${m[2]}`.toLowerCase();
}

// A repository as the GitHub API describes it.
export const repoFrom = (r: { name: string; html_url: string; description: string | null; fork: boolean; stargazers_count: number; language: string | null; topics?: string[] }): Repo => ({
  name: r.name,
  url: r.html_url,
  text: (r.description ?? "").trim(),
  fork: !!r.fork,
  stars: r.stargazers_count || 0,
  language: r.language || null,
  topics: r.topics ?? [],
});

// A repository added by its address, on any git host. What GitHub knows about it fills in what was not typed.
export function addedRepo(r: CustomRepo, d: Data): Repo {
  const known = d.linked?.[githubKey(r.url) ?? ""];
  const own = { name: r.name, url: r.url, text: r.text || known?.text || "", language: r.language || known?.language || null };
  return known ? { ...known, ...own } : { ...own, fork: false, stars: 0, topics: [], external: true };
}

export function customRepo(s: ProjectsData, name: string, d: Data): Repo | undefined {
  const r = s.custom.find((x) => x.name === name);
  return r && addedRepo(r, d);
}

export function projectList(s: ProjectsData, d: Data): Repo[] {
  if (s.source === "manual") return s.repos.map((n) => customRepo(s, n, d) ?? d.all.find((r) => r.name === n)).filter((r): r is Repo => !!r);
  const pool = d.all.filter((r) => s.forks || !r.fork);
  const count = Math.min(PROJECTS_MOST, s.count || 6);
  if (s.source === "recent") return pool.slice(0, count);
  // The pins come first, so a card keeps the choice GitHub made; the rest follows by stars.
  const pins = d.pins.filter((r) => pool.some((x) => x.name === r.name) || !d.all.length || r.fork);
  const names = new Set(pins.map((r) => r.name));
  return (s.forks ? [...pool].sort((a, b) => b.stars - a.stars) : [...pins, ...pool.filter((r) => !names.has(r.name)).sort((a, b) => b.stars - a.stars)]).slice(0, count);
}

export function projectView(s: ProjectsData, repo: Repo, index: number) {
  const o = s.overrides[repo.name] ?? {};
  return {
    title: o.title?.trim() || repo.name,
    text: o.text || repo.text || s.empty,
    icon: o.icon || pickIcon(repo),
    shape: o.shape || CARD_SHAPES[index % CARD_SHAPES.length],
    tags: [...(repo.fork && s.fork ? [s.fork] : []), ...(repo.language ? [repo.language] : []), ...(s.topics ? repo.topics.slice(0, 4) : [])],
  };
}

const up = (delay: number, body: string) => `<g class="up" style="animation-delay:${delay.toFixed(2)}s">${body}</g>`;
const rect = (x: number, y: number, w: number, h: number, r: number, fill: string) => `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${w.toFixed(1)}" height="${h.toFixed(1)}" rx="${r}" fill="${fill}"/>`;

export function projectsSection(ctx: Ctx, s: ProjectsData, box: Box): Drawn {
  const { d, p, i } = ctx;
  const { w } = box;
  const repos = projectList(s, d);
  if (!repos.length) return blank(ctx, box);
  const views = repos.map((r, n) => ({ r, ...projectView(s, r, n) }));
  const layout = s.layout ?? "cards";
  const b: string[] = [];
  const hot: Hot[] = [];
  const link = (r: Repo, x: number, y: number, bw: number, h: number) => /^(https?:|mailto:)/i.test(r.url) && hot.push({ x, y, w: bw, h, url: r.url, alt: s.overrides[r.name]?.title?.trim() || r.name });
  const stars = (r: Repo) => (r.external ? "" : fmt(r.stars));

  // Tags in rows; hands back the drawing and how tall it is.
  const tagRows = (tags: string[], room: number, q = p) => {
    const placed: { x: number; y: number; tag: string }[] = [];
    let x = 0;
    let y = 0;
    let row = 0;
    for (const tag of tags) {
      const [, cw, ch] = chip(i, p, 0, 0, tag, { h: 28, size: 13, max: room });
      if (x && x + cw > room) {
        x = 0;
        y += row + 6;
        row = 0;
      }
      placed.push({ x, y, tag });
      x += cw + 6;
      row = Math.max(row, ch);
    }
    return { h: y + row, draw: (tx: number, ty: number, delay: number) => placed.map((t, n) => chip(i, q, tx + t.x, ty + t.y, t.tag, { delay: delay + n * 0.05, h: 28, size: 13, style: "tonal", max: room })[0]).join("") };
  };

  if (layout === "chips") {
    let x = 0;
    let y = 0;
    let tall = 0;
    views.forEach((v, n) => {
      const count = stars(v.r);
      const cw = count ? textWidth(count, 14, 600) + 34 : 0;
      const name = wrap(v.title, 16, w - 70 - cw, 600);
      const all = 52 + Math.max(...name.map((l) => textWidth(l, 16, 600))) + 18 + cw;
      const h = 44 + (name.length - 1) * 20;
      if (x && x + all > w) {
        x = 0;
        y += Math.max(56, tall + 8);
        tall = 0;
      }
      b.push(piece(x, y, all, h, pop(rect(x, y, all, h, 22, p.surfaceContainerHigh) + `<path d="${shape(v.shape, x + 24, y + 22, 16)}" fill="${p.primaryContainer}"/>` + icon(i, v.icon, x + 15, y + 13, 18, p.onPrimaryContainer) + lines(name, x + 50, y + 28, 20, 16, p.onSurface, { weight: 600 }) + (count ? icon(i, "star", x + all - cw - 2, y + h / 2 - 9, 18, p.primary) + txt(x + all - 16, y + h / 2 + 5, count, 14, p.onSurfaceVariant, { weight: 600, anchor: "end" }) : ""), 0.1 + n * 0.05)));
      link(v.r, x, y, all, h);
      x += all + 8;
      tall = Math.max(tall, h);
    });
    return { body: b.join(""), h: y + tall, hot };
  }

  if (layout === "rows") {
    let y = 0;
    views.forEach((v, n) => {
      const count = stars(v.r);
      const side = count ? textWidth(count, 15, 600) + 84 : 52;
      const room = w - 76 - side;
      const name = wrap(v.title, 18, room, 650);
      const text = v.text ? wrap(v.text, 14.5, room) : [];
      const tags = tagRows(v.tags, room);
      const h = Math.max(76, 22 + name.length * 23 + text.length * 20 + (v.tags.length ? tags.h + 12 : 0) + 14);
      b.push(piece(0, y, w, h, up(0.1 + n * 0.06,
        rect(0, y, w, h, 22, p.surfaceContainerHigh) +
          pop(`<path d="${shape(v.shape, 42, y + 38, 24)}" fill="${p.primaryContainer}"/>` + icon(i, v.icon, 30, y + 26, 24, p.onPrimaryContainer), 0.15 + n * 0.06) +
          lines(name, 80, y + 34, 23, 18, p.onSurface, { weight: 650 }) +
          lines(text, 80, y + 34 + name.length * 23, 20, 14.5, p.onSurfaceVariant) +
          (v.tags.length ? tags.draw(80, y + 26 + name.length * 23 + text.length * 20, 0.2 + n * 0.06) : "") +
          (count ? icon(i, "star", w - side + 10, y + 28, 19, p.primary) + txt(w - 46, y + 43, count, 15, p.onSurfaceVariant, { weight: 600, anchor: "end" }) : "") +
          icon(i, "arrow_outward", w - 38, y + 28, 19, p.onSurfaceVariant))));
      link(v.r, 0, y, w, h);
      y += h + 10;
    });
    return { body: b.join(""), h: y - 10, hot };
  }

  // Cards, two to a row. In the feature layout the first one has a row to itself.
  const gap = 14;
  const lead = layout === "feature" ? 1 : 0;
  const cols = w < 500 ? 1 : 2;
  const groups = [...(lead ? [views.slice(0, 1)] : []), ...Array.from({ length: Math.ceil((views.length - lead) / cols) }, (_, r) => views.slice(lead + r * cols, lead + (r + 1) * cols))];
  let y = 0;
  let n = 0;
  groups.forEach((group, g) => {
    const big = !!lead && g === 0;
    // One left over at the end takes the whole row.
    const cw = big || cols === 1 || (group.length === 1 && views.length > 1) ? w : (w - gap) / 2;
    const size = big ? 30 : 22;
    const laid = group.map((v) => {
      const name = wrap(v.title, size, cw - 48, 650);
      const text = v.text ? wrap(v.text, big ? 17 : 15, cw - 48) : [];
      const count = stars(v.r);
      const tags = tagRows(v.tags, cw - 48 - (count ? textWidth(count, 14, 600) + 34 : 0), big ? { ...p, secondaryContainer: p.primary, onSecondaryContainer: p.onPrimary } : p);
      const head = 92 + name.length * size * 1.2;
      const lh = big ? 24 : 21;
      return { v, name, text, count, tags, head, lh, h: head + text.length * lh + 18 + Math.max(28, tags.h) + 22 };
    });
    const h = Math.max(...laid.map((q) => q.h));
    laid.forEach((q, k) => {
      const x = k * (cw + gap);
      const delay = 0.08 * n++;
      const fg = big ? p.onPrimaryContainer : p.onSurface;
      const soft = big ? p.onPrimaryContainer : p.onSurfaceVariant;
      const foot = y + h - 22 - Math.max(28, q.tags.h);
      b.push(piece(x, y, cw, h, up(0.08 + delay,
        rect(x, y, cw, h, 28, big ? p.primaryContainer : p.surfaceContainerHigh) +
          pop(turning(q.v.shape, x + 50, y + 50, 28, "spin", big ? p.primary : p.primaryContainer), 0.1 + delay) +
          pop(icon(i, q.v.icon, x + 38, y + 38, 24, big ? p.onPrimary : p.onPrimaryContainer), 0.18 + delay) +
          `<circle cx="${(x + cw - 40).toFixed(1)}" cy="${y + 40}" r="18" fill="${big ? p.primary : p.surfaceContainerHighest}"/>` +
          icon(i, "arrow_outward", x + cw - 50, y + 30, 20, big ? p.onPrimary : p.onSurfaceVariant) +
          lines(q.name, x + 24, y + 92 + size * 0.86, size * 1.2, size, fg, { weight: 650 }) +
          lines(q.text, x + 24, y + q.head + (big ? 20 : 16), q.lh, big ? 17 : 15, soft) +
          q.tags.draw(x + 24, foot, 0.3 + delay) +
          (q.count ? pop(icon(i, "star", x + cw - 24 - textWidth(q.count, 14, 600) - 23, y + h - 46, 19, big ? p.onPrimaryContainer : p.primary) + txt(x + cw - 24, y + h - 31, q.count, 14, soft, { weight: 600, anchor: "end" }), 0.4 + delay) : ""))));
      link(q.v.r, x, y, cw, h);
    });
    y += h + gap;
  });
  return { body: b.join(""), h: y - gap, hot };
}
