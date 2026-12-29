// The words behind the pictures: a plain markdown README built from the cards, and the alt text
// each picture carries. Nothing here draws; the renderer and the app both read from it.

import { buttonUrl } from "./blocks";
import { cardFilled, cardRows, sectionsOf } from "./cards";
import { firstLink, plainText } from "./frame";
import { projectList, projectView } from "./projects";
import { codeText, parseTable } from "./sections";
import { tileValue } from "./tiles";
import type {
  ActivityData, BadgesData, CardType, CommandsData, Config, ContributingData, CtaData, Data,
  Divider, GalleryData, LanguagesData, LicenseData, LinksData, ListData, ProgressData,
  ProjectsData, RepoCard, ShortcutsData, TableData, TextCardData, TilesData, TreeData,
} from "./types";

// The language of the README as its words give it away. Only connectors use it.
export const looksRussian = (c: Config) =>
  /[а-яё]/i.test([c.hero?.greeting, c.hero?.subtitle, ...(c.cards ?? []).flatMap((k) => [k.title ?? "", k.note ?? ""])].join(" "));

const link = (label: string, url?: string) => (url?.trim() ? `[${label}](${url.trim()})` : label);

const fenceOf = (body: string, language: string) => {
  const fence = "`".repeat(Math.max(3, ...[...body.matchAll(/`+/g)].map((m) => m[0].length + 1)));
  return `${fence}${language.trim()}\n${body}\n${fence}`;
};

const pct = (v: number, total: number) => `${((100 * v) / total).toFixed(1).replace(/\.0$/, "")}%`;

function heroText(h: Config["hero"]): string {
  const out: string[] = [];
  const name = [h.greeting, h.name].filter((x) => x?.trim()).join(" ");
  if (name) out.push(`# ${name}`);
  if (h.subtitle?.trim()) out.push(h.subtitle.trim());
  const chips = (h.chips ?? []).map((x) => x.label.trim()).filter(Boolean);
  if (chips.length) out.push(chips.join(" · "));
  return out.join("\n\n");
}

function listText(s: ListData, ru: boolean): string {
  const layout = s.layout ?? "rows";
  const out: string[] = [];
  for (const g of s.groups) {
    const items = g.items.filter((x) => x.label.trim() || x.text?.trim());
    if (!items.length) continue;
    if (g.title.trim()) out.push(`**${g.title.trim()}**`);
    items.forEach((x, n) => {
      const label = link(x.label.trim() || plainText(x.text ?? ""), x.url?.trim() || firstLink(x.label, x.text));
      const text = x.text?.trim() && x.label.trim() ? `: ${x.text.trim()}` : "";
      if (layout === "checks") out.push(`- [${x.done ? "x" : " "}] ${label}${text}`);
      else if (layout === "steps") out.push(`${n + 1}. ${label}${text}`);
      else out.push(`- ${label}${text}`);
    });
    out.push("");
  }
  return out.join("\n").trim();
}

function commandsText(s: CommandsData): string {
  const out: string[] = [];
  if (s.caption.trim()) out.push(s.caption.trim());
  for (const g of s.groups) {
    const body = codeText(g);
    if (!body.trim()) continue;
    if (g.label.trim()) out.push(`**${g.label.trim()}**`);
    if (g.caption?.trim()) out.push(g.caption.trim());
    out.push(fenceOf(body, g.language));
  }
  return out.join("\n\n");
}

function tableText(s: TableData): string {
  const rows = parseTable(s.rows).slice(0, 24).map((r) => r.slice(0, 6));
  if (!rows.length) return "";
  const cols = Math.max(...rows.map((r) => r.length));
  const cell = (v: string | undefined) => (v ?? "").replace(/\|/g, "\\|").replace(/\s+/g, " ").trim();
  const line = (r: string[]) => `| ${Array.from({ length: cols }, (_, n) => cell(r[n])).join(" | ")} |`;
  if (rows.length === 1) return line(rows[0]);
  return [line(rows[0]), `| ${Array.from({ length: cols }, () => "---").join(" | ")} |`, ...rows.slice(1).map(line)].join("\n");
}

function activityText(s: ActivityData, d: Data, ru: boolean): string {
  const layout = s.layout ?? "heatmap";
  if (layout === "bars") {
    const n = Math.max(7, Math.min(90, s.days || 30));
    const total = d.series.slice(-n).reduce((a, v) => a + v, 0);
    return ru ? `Вклады за последние ${n} дней: ${total}.` : `Contributions in the last ${n} days: ${total}.`;
  }
  const year = ru ? `Вкладов за год: ${d.contributions}.` : `Contributions this year: ${d.contributions}.`;
  const streak = ru
    ? `Текущая серия: ${d.streak.current} дн. Рекорд: ${d.streak.longest} дн.`
    : `Current streak: ${d.streak.current} days. Longest streak: ${d.streak.longest} days.`;
  return `${year} ${streak}`;
}

// One section of a card, as markdown. The card's heading and note are added by the caller.
function sectionText(type: CardType, data: RepoCard["data"], c: Config, d: Data, ru: boolean): string {
  switch (type) {
    case "hero":
      return heroText(data as Config["hero"]);
    case "divider": {
      const s = data as Divider;
      return s.text.trim() ? `**${s.text.trim()}**` : "";
    }
    case "tiles": {
      const s = data as TilesData;
      return s.tiles.map((t) => `- **${t.label.trim() || t.kind}**: ${tileValue(t, d)}`).join("\n");
    }
    case "list":
      return listText(data as ListData, ru);
    case "gallery": {
      const s = data as GalleryData;
      const items = s.items.map((x) => x.caption.trim()).filter(Boolean);
      return items.map((x) => `- ${x}`).join("\n");
    }
    case "commands":
      return commandsText(data as CommandsData);
    case "tree": {
      const s = data as TreeData;
      const tree = s.tree.trim();
      if (!tree) return "";
      // A pasted markdown fence comes back off, so the text lands inside our own block.
      const body = tree.replace(/^```[^\n]*\n?/, "").replace(/\n?```$/, "").trim();
      return fenceOf(body, "");
    }
    case "shortcuts": {
      const s = data as ShortcutsData;
      const items = s.items.filter((x) => x.keys.trim());
      if (!items.length) return "";
      const head = ru ? "| Клавиши | Действие |\n| --- | --- |" : "| Keys | Action |\n| --- | --- |";
      return [head, ...items.map((x) => `| ${x.keys.trim()} | ${x.label.trim()} |`)].join("\n");
    }
    case "languages": {
      const s = data as LanguagesData;
      const skip = new Set((s.skip ?? "").split(",").map((x) => x.trim().toLowerCase()).filter(Boolean));
      const langs = d.languages.filter(([n]) => n !== "Markdown" && n !== "Text" && !skip.has(n.toLowerCase())).slice(0, s.count || 8);
      if (!langs.length) return "";
      const total = langs.reduce((a, [, v]) => a + v, 0) || 1;
      return langs.map(([name, v]) => `- ${name}: ${pct(v, total)}`).join("\n");
    }
    case "contributing": {
      const s = data as ContributingData;
      return s.cards
        .filter((x) => x.title.trim() || x.text.trim())
        .map((x) => {
          const title = link(x.title.trim(), x.url?.trim() || firstLink(x.title, x.text));
          return `${title ? `**${title}**` : ""}${title && x.text.trim() ? ": " : ""}${plainText(x.text).trim()}`;
        })
        .filter(Boolean)
        .map((x) => `- ${x}`)
        .join("\n");
    }
    case "license": {
      const s = data as LicenseData;
      const name = link(s.name.trim(), s.url?.trim());
      const parts: string[] = [];
      if (name) parts.push(`**${name}**`);
      if (s.text.trim()) parts.push(plainText(s.text).trim());
      return parts.join("\n\n");
    }
    case "text":
      return (data as TextCardData).markdown.trim();
    case "cta": {
      const s = data as CtaData;
      const out: string[] = [];
      if (!s.compact && s.body.trim()) out.push(plainText(s.body).trim());
      const buttons = s.buttons.filter((b) => b.label.trim()).map((b) => link(b.label.trim(), buttonUrl(c, b.url.trim())));
      if (buttons.length) out.push(buttons.join(" · "));
      return out.join("\n\n");
    }
    case "links": {
      const s = data as LinksData;
      return s.items.filter((x) => x.label.trim()).map((x) => `- ${link(x.label.trim(), x.url?.trim())}`).join("\n");
    }
    case "badges": {
      const s = data as BadgesData;
      return s.items
        .filter((x) => x.label.trim() || x.value.trim())
        .map((x) => {
          const label = x.label.trim();
          const value = x.value.trim();
          const head = label ? (x.url?.trim() ? link(label, x.url.trim()) : label) : "";
          return `- ${head}${head && value ? ": " : ""}${value}`;
        })
        .join("\n");
    }
    case "table":
      return tableText(data as TableData);
    case "progress": {
      const s = data as ProgressData;
      return s.items
        .filter((x) => x.label.trim())
        .map((x) => {
          const v = Math.max(0, Math.min(100, parseFloat(x.value) || 0));
          const note = x.note?.trim() ? ` (${plainText(x.note).trim()})` : "";
          return `- ${x.label.trim()}: ${Math.round(v)}%${note}`;
        })
        .join("\n");
    }
    case "projects": {
      const s = data as ProjectsData;
      const repos = projectList(s, d);
      return repos
        .map((r, n) => {
          const v = projectView(s, r, n);
          const meta = [...v.tags, ...(r.external || !r.stars ? [] : [`★ ${r.stars}`])].join(" · ");
          const text = v.text?.trim() ? `: ${plainText(v.text).trim()}` : "";
          return `- **${link(v.title, r.url)}**${meta ? ` (${meta})` : ""}${text}`;
        })
        .join("\n");
    }
    case "activity":
      return activityText(data as ActivityData, d, ru);
    case "socials": {
      const s = data as Config["socials"];
      return s.items
        .filter((x) => x.url.trim())
        .map((x) => `- ${link(x.icon.replace(/^brand:/, "").replace(/[-_]/g, " "), x.url.trim())}`)
        .join("\n");
    }
    case "buttons": {
      const s = data as Config["buttons"];
      return s.items.filter((x) => x.label.trim()).map((x) => `- ${link(x.label.trim(), buttonUrl(c, x.url.trim()))}`).join("\n");
    }
    default:
      return "";
  }
}

// One card as markdown: its heading, its note and every section it holds.
export function cardPlain(c: Config, d: Data, card: RepoCard, ru = looksRussian(c)): string {
  if (card.type === "hero") return heroText(card.data as Config["hero"]);
  if (card.type === "divider") return sectionText("divider", card.data, c, d, ru);
  const parts: string[] = [];
  const title = card.title?.trim();
  if (title) parts.push(`## ${title}`);
  if (card.note?.trim()) parts.push(card.note.trim());
  sectionsOf(card).forEach((sec, n) => {
    const body = sectionText(sec.type, sec.data, c, d, ru).trim();
    if (!body) return;
    if (n && sec.title?.trim()) parts.push(`### ${sec.title.trim()}`);
    parts.push(body);
  });
  return parts.join("\n\n");
}

// The whole README in words, in the order its cards are drawn.
export function readmeText(c: Config, d: Data): string {
  const ru = looksRussian(c);
  const out: string[] = [];
  for (const row of cardRows(c, d)) {
    for (const card of row.filter((k) => cardFilled(k, d))) {
      const text = cardPlain(c, d, card, ru).trim();
      if (text) out.push(text);
    }
  }
  return out.join("\n\n") + (out.length ? "\n" : "");
}

// The same words flattened into one line for an image's alt attribute.
export function plainLine(markdown: string): string {
  const text = markdown
    .replace(/^```[^\n]*$/gm, " ")
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/^\s*\|?\s*:?-{3,}.*$/gm, " ")
    .replace(/^\s{0,3}#{1,6}\s+/gm, "")
    .replace(/^\s*[-*+]\s+\[[ xX]\]\s+/gm, "")
    .replace(/^\s*(?:[-*+]|\d+\.)\s+/gm, "")
    .replace(/^\s*>\s?/gm, "")
    .replace(/\|/g, " ")
    .replace(/(\*\*|`|~~)/g, "")
    .replace(/(^|[\s(])\*([^*\n]+)\*(?=[\s).,!?:;]|$)/g, "$1$2")
    .replace(/\s+/g, " ")
    .trim();
  return text;
}

const ALT_MAX = 1000;

// What a picture of a card says to a screen reader and to a crawler.
export function cardAlt(c: Config, d: Data, card: RepoCard, ru = looksRussian(c)): string {
  const line = plainLine(cardPlain(c, d, card, ru));
  if (line.length <= ALT_MAX) return line;
  const cut = line.slice(0, ALT_MAX);
  return `${cut.slice(0, Math.max(1, cut.lastIndexOf(" ")))}...`;
}
