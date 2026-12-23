import type { Ctx } from "./blocks";
import type { Box, Drawn } from "./frame";
import { mix, pop, txt } from "./kit";
import type { ActivityData, Palette } from "./types";

// The contributions of a profile, drawn four ways from one series of daily counts.

// Empty, then four steps up to the main colour.
const levelColors = (p: Palette) => {
  const base = p.surfaceContainerHighest;
  return [base, mix(base, p.primary, 0.4), mix(base, p.primary, 0.65), mix(base, p.primary, 0.85), p.primary];
};

const level = (count: number, peak: number) => (count === 0 ? 0 : Math.min(4, 1 + Math.floor((3 * count) / Math.max(1, peak) + 0.5)));

const DAY = 86400000;

// Totals per calendar month (UTC, like the daily series), the current one last.
function monthly(series: number[], months: number, ru: boolean, now = new Date()) {
  const totals = new Map<string, number>();
  const today = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  series.forEach((count, k) => {
    const day = new Date(today - (series.length - 1 - k) * DAY);
    const key = `${day.getUTCFullYear()}-${day.getUTCMonth()}`;
    totals.set(key, (totals.get(key) ?? 0) + count);
  });
  return Array.from({ length: months }, (_, n) => {
    const day = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - (months - 1 - n), 1));
    return { label: day.toLocaleString(ru ? "ru-RU" : "en-US", { month: "short", timeZone: "UTC" }).replace(".", ""), total: totals.get(`${day.getUTCFullYear()}-${day.getUTCMonth()}`) ?? 0 };
  });
}

export function activitySection(ctx: Ctx, s: ActivityData, { w }: Box): Drawn {
  const { d, p } = ctx;
  const series = d.series ?? [];
  const levels = levelColors(p);
  const layout = s.layout ?? "heatmap";
  // The letters of the week say which language the card is in.
  const ru = /[а-яё]/i.test(s.weekdays);

  if (layout === "bars") {
    const n = Math.max(7, Math.min(90, s.days || 30));
    const tail = series.slice(-n);
    const days = [...Array<number>(n - tail.length).fill(0), ...tail];
    const peak = Math.max(1, ...days);
    const gap = n > 45 ? 2 : 4;
    const bw = (w - gap * (n - 1)) / n;
    const tall = 76;
    return {
      h: tall,
      body: days
        .map((count, k) => {
          const bh = count ? Math.max(8, (tall * count) / peak) : 6;
          return pop(`<rect x="${(k * (bw + gap)).toFixed(1)}" y="${(tall - bh).toFixed(1)}" width="${bw.toFixed(1)}" height="${bh.toFixed(1)}" rx="${(bw / 2).toFixed(1)}" fill="${levels[level(count, peak)]}"/>`, 0.2 + k * (0.6 / n));
        })
        .join(""),
    };
  }

  if (layout === "months") {
    const count = Math.max(3, Math.min(12, s.months || 12));
    const months = monthly(series, count, ru);
    const peak = Math.max(1, ...months.map((m) => m.total));
    const gap = w < 500 ? 4 : 10;
    const col = (w - gap * (count - 1)) / count;
    const base = (s.values ? 22 : 0) + 168;
    const bar = Math.min(count <= 6 ? 56 : 34, col - 4);
    return {
      h: base + 26,
      body: months
        .map(({ label, total }, n) => {
          const bh = total ? Math.max(6, (168 * total) / peak) : 6;
          const cx = n * (col + gap) + col / 2;
          return pop(
            `<rect x="${(cx - bar / 2).toFixed(1)}" y="${(base - bh).toFixed(1)}" width="${bar.toFixed(1)}" height="${bh.toFixed(1)}" rx="${Math.min(bar / 2, bh / 2).toFixed(1)}" fill="${levels[level(total, peak)]}"/>` +
              (s.values ? txt(cx, base - bh - 8, String(total), w < 500 ? 11 : 13, p.onSurfaceVariant, { weight: 600, anchor: "middle" }) : "") +
              txt(cx, base + 22, label, w < 500 ? 11 : 13, p.onSurfaceVariant, { weight: 500, anchor: "middle" }),
            0.2 + n * 0.04,
          );
        })
        .join(""),
    };
  }

  if (layout === "calendar") {
    const gap = 6;
    const cw = (w - gap * 6) / 7;
    const ch = 46;
    const peak = Math.max(1, ...d.days.flat().map((x) => x?.c ?? 0));
    const b = [...`${s.weekdays}       `].slice(0, 7).map((letter, n) => txt(n * (cw + gap) + cw / 2, 12, letter, 12, p.onSurfaceVariant, { weight: 600, cls: "fade", delay: 0.15, anchor: "middle" }));
    d.days.forEach((week, r) =>
      week.forEach((day, c) => {
        const x = c * (cw + gap);
        const y = 24 + r * (ch + 6);
        const delay = 0.2 + (r * 7 + c) * 0.025;
        if (!day) {
          b.push(pop(`<rect x="${(x + 0.75).toFixed(1)}" y="${y + 0.75}" width="${(cw - 1.5).toFixed(1)}" height="${ch - 1.5}" rx="14" fill="none" stroke="${p.outlineVariant}" stroke-width="1.5" stroke-dasharray="4 4"/>`, delay));
          return;
        }
        const lvl = level(day.c, peak);
        b.push(pop(
          `<rect x="${x.toFixed(1)}" y="${y}" width="${cw.toFixed(1)}" height="${ch}" rx="14" fill="${levels[lvl]}"/>` +
            (day.today ? `<rect x="${(x + 2).toFixed(1)}" y="${y + 2}" width="${(cw - 4).toFixed(1)}" height="${ch - 4}" rx="12" fill="none" stroke="${lvl >= 2 ? p.onPrimary : p.primary}" stroke-width="2"/>` : "") +
            txt(x + cw / 2, y + ch / 2 + 5, String(day.day), 14, lvl >= 2 ? p.onPrimary : p.onSurfaceVariant, { weight: 600, anchor: "middle" }),
          delay,
        ));
      }),
    );
    return { body: b.join(""), h: 24 + Math.max(1, d.days.length) * (ch + 6) - 6 };
  }

  // Heatmap: one cell per day, Sunday at the top. A narrow card shows as many weeks as stay readable.
  const now = new Date();
  const today = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  const gap = 4;
  const cols = Math.max(4, Math.min(52, s.weeks || 52, Math.floor((w + gap) / (9 + gap))));
  const cell = Math.min(22, (w - gap * (cols - 1)) / cols);
  const left = (w - (cols * (cell + gap) - gap)) / 2;
  const start = today - new Date(today).getUTCDay() * DAY - (cols - 1) * 7 * DAY;
  const cells = Array.from({ length: cols * 7 }, (_, k) => {
    const t = start + k * DAY;
    const at = series.length - 1 - Math.round((today - t) / DAY);
    return { x: left + Math.floor(k / 7) * (cell + gap), y: (k % 7) * (cell + gap), n: series[at] ?? 0, t };
  }).filter((x) => x.t <= today);
  const peak = Math.max(1, ...cells.map((x) => x.n));
  const r = s.cell === "square" ? Math.min(3, cell / 4) : cell / 2 - 0.01;
  const b = cells.map(({ x, y, n, t }) => {
    const ring = t === today ? ` stroke="${p.primary}" stroke-width="1.5"` : "";
    const fill = levels[level(n, peak)];
    return s.cell === "dot"
      ? `<circle cx="${(x + cell / 2).toFixed(2)}" cy="${(y + cell / 2).toFixed(2)}" r="${(cell * (n ? 0.5 : 0.32)).toFixed(2)}" fill="${fill}"${ring}/>`
      : `<rect x="${x.toFixed(2)}" y="${y.toFixed(2)}" width="${cell.toFixed(2)}" height="${cell.toFixed(2)}" rx="${r.toFixed(2)}" fill="${fill}"${ring}/>`;
  });
  let h = 7 * (cell + gap) - gap;
  // The five levels, from none to most. No words, so it reads the same in any language.
  if (s.legend) {
    levels.forEach((col, n) => b.push(`<rect x="${(w - 5 * 16 + 4 + n * 16).toFixed(1)}" y="${(h + 16).toFixed(1)}" width="12" height="12" rx="${s.cell === "square" ? 3 : 6}" fill="${col}"/>`));
    h += 28;
  }
  return { body: `<g class="fade">${b.join("")}</g>`, h };
}
