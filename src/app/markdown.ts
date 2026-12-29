// Markdown to HTML for the GitHub preview. A small GitHub-flavoured subset with raw HTML blocks,
// written here because the preview frame stays free of third-party scripts.

export interface MarkdownOptions {
  pic?: (pair: string) => string;
  link?: (url: string) => string | null;
  image?: (url: string) => string | null;
}

const NAMED: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: "\u00a0", "#39": "'" };

function decodeEntities(s: string): string {
  return s.replace(/&(?:#(\d+)|#x([0-9a-f]+)|([a-z][a-z0-9]+));/gi, (full, dec: string | undefined, hex: string | undefined, name: string | undefined) => {
    if (dec) return String.fromCodePoint(Number(dec));
    if (hex) return String.fromCodePoint(parseInt(hex, 16));
    return (name && NAMED[name.toLowerCase()]) ?? full;
  });
}

const escCode = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const escAttr = (s: string) => s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

const ALLOWED_TAGS = new Set([
  "a", "abbr", "b", "blockquote", "br", "caption", "code", "dd", "del", "details", "div", "dl", "dt", "em",
  "figcaption", "figure", "h1", "h2", "h3", "h4", "h5", "h6", "hr", "i", "img", "kbd", "li", "mark", "ol",
  "p", "pre", "s", "samp", "small", "span", "strong", "sub", "summary", "sup", "table", "tbody", "td",
  "tfoot", "th", "thead", "tr", "u", "ul", "var", "wbr",
]);

const ALLOWED_ATTRS = new Set([
  "align", "alt", "aria-label", "class", "colspan", "dir", "height", "id", "lang", "media", "open", "rel",
  "rowspan", "src", "srcset", "start", "target", "title", "width",
]);

function parseAttrs(raw: string): [string, string | null][] {
  const out: [string, string | null][] = [];
  const re = /([^\s"'<>/=]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(raw))) {
    const name = m[1].toLowerCase();
    const value = m[2] ?? m[3] ?? m[4];
    out.push([name, value === undefined ? null : decodeEntities(value)]);
  }
  return out;
}

function safeLink(url: string): string | null {
  const u = url.trim();
  if (/^(https?:|mailto:|tel:)/i.test(u)) return u;
  if (/^[a-z][a-z0-9+.-]*:/i.test(u)) return null;
  return u || null;
}

function safeImage(url: string): string | null {
  const u = url.trim();
  if (/^(https?:|blob:)/i.test(u)) return u;
  if (/^data:image\/(?:png|jpe?g|gif|webp);/i.test(u)) return u;
  if (/^[a-z][a-z0-9+.-]*:/i.test(u)) return null;
  return u || null;
}

function resolveLink(url: string, opts: MarkdownOptions): string | null {
  const to = opts.link ? opts.link(url) : safeLink(url);
  if (!to || /^(?:javascript|vbscript|data):/i.test(to.trim())) return null;
  return to;
}

function resolveImage(url: string, opts: MarkdownOptions): string | null {
  if (opts.image) {
    const to = opts.image(url);
    return to ? safeImage(to) : null;
  }
  return safeImage(url);
}

function getAttr(tag: string, name: string): string | null {
  const raw = /^<[^\s>]+\s*([\s\S]*?)\/?>$/.exec(tag)?.[1] ?? "";
  const hit = parseAttrs(raw).find(([k]) => k === name);
  return hit ? hit[1] ?? "" : null;
}

function serializeAttrs(attrs: [string, string | null][]): string {
  return attrs.map(([k, v]) => (v === null ? ` ${k}` : ` ${k}="${escAttr(v)}"`)).join("");
}

function rewritePictures(html: string, opts: MarkdownOptions): string {
  return html.replace(/<picture\b[^>]*>([\s\S]*?)<\/picture\s*>/gi, (_, inner: string) => {
    const image = /<img\b[^>]*>/i.exec(inner);
    if (!image) return inner;
    const img = image[0];
    const src = getAttr(img, "src") ?? "";
    const source = /<source\b[^>]*>/i.exec(inner);
    const dark = source ? getAttr(source[0], "srcset") : null;
    const attrs = parseAttrs(/^<img\b([\s\S]*?)\/?>$/i.exec(img)?.[1] ?? "").filter(([k]) => k !== "src" && k !== "srcset");
    const chosen = dark && src && opts.pic ? opts.pic(`${dark.split(/\s+/)[0]}|${src}`) : src;
    const all: [string, string | null][] = [["src", chosen], ...attrs];
    return `<img${serializeAttrs(all)}>`;
  });
}

function sanitizeTag(tag: string, opts: MarkdownOptions): string {
  const m = /^<(\/?)\s*([a-zA-Z][\w:-]*)([\s\S]*?)\/?>$/.exec(tag);
  if (!m) return escCode(tag);
  const closing = m[1] === "/";
  const name = m[2].toLowerCase();
  if (!ALLOWED_TAGS.has(name)) return "";
  if (closing) return `</${name}>`;
  const rest = m[3].replace(/\/\s*$/, "");
  const attrs = parseAttrs(rest).filter(([k]) => ALLOWED_ATTRS.has(k) || k === "href");
  if (name === "a") {
    const href = attrs.find(([k]) => k === "href")?.[1] ?? null;
    const title = attrs.find(([k]) => k === "title")?.[1] ?? null;
    const to = href !== null ? resolveLink(href, opts) : null;
    if (!to) return "<a>";
    return `<a href="${escAttr(to)}"${title !== null ? ` title="${escAttr(title)}"` : ""} target="_blank" rel="noopener">`;
  }
  if (name === "img") {
    const out: [string, string | null][] = [];
    for (const [k, v] of attrs) {
      if (k === "src") {
        const to = v !== null ? resolveImage(v, opts) : null;
        if (to) out.push([k, to]);
      } else if (k === "srcset") {
        // A plain image never needs a source set in the preview.
      } else {
        out.push([k, v]);
      }
    }
    return `<img${serializeAttrs(out)}>`;
  }
  return `<${name}${serializeAttrs(attrs.filter(([k]) => k !== "href"))}>`;
}

function sanitizeHtml(html: string, opts: MarkdownOptions): string {
  const clean = html
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<(script|style|iframe|object|embed|template|noscript|svg|math|form)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, "")
    .replace(/<(?:script|style|iframe|object|embed|template|noscript|svg|math|form|link|meta|base)\b[^>]*\/?>/gi, "");
  const pictured = rewritePictures(clean, opts);
  return pictured.replace(/<\/?[a-zA-Z][^>]*>/g, (tag) => sanitizeTag(tag, opts));
}

function unescapeMd(s: string): string {
  return s.replace(/\\([\\`*_{}\[\]()#+\-.!|~<>])/g, "$1");
}

function plainLabel(label: string): string {
  const flat = label
    .replace(/`([^`]*)`/g, "$1")
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/<[^>]+>/g, "")
    .replace(/(\*\*|__|\*|_|~~)/g, "")
    .replace(/\\([\\`*_{}\[\]()#+\-.!|~<>])/g, "$1")
    .replace(/\s+/g, " ")
    .trim();
  return decodeEntities(flat);
}

function findClose(src: string, from: number, token: string): number {
  let i = from;
  while ((i = src.indexOf(token, i)) >= 0) {
    let slashes = 0;
    for (let j = i - 1; j >= 0 && src[j] === "\\"; j--) slashes++;
    if (slashes % 2 === 0) {
      if (token[0] === "_" && i + token.length < src.length && /\w/.test(src[i + token.length])) {
        i += token.length;
        continue;
      }
      return i;
    }
    i += token.length;
  }
  return -1;
}

function findBracket(src: string, open: number): number {
  let depth = 0;
  for (let i = open; i < src.length; i++) {
    const c = src[i];
    if (c === "\\") {
      i++;
      continue;
    }
    if (c === "`") {
      let run = 1;
      while (src[i + run] === "`") run++;
      const close = src.indexOf("`".repeat(run), i + run);
      if (close > 0) {
        i = close + run - 1;
        continue;
      }
    }
    if (c === "[") depth++;
    else if (c === "]") {
      depth--;
      if (depth === 0) return i;
    }
  }
  return -1;
}

function parseDestination(src: string, paren: number): { url: string; title: string; end: number } | null {
  let i = paren + 1;
  while (i < src.length && /\s/.test(src[i])) i++;
  let url = "";
  if (src[i] === "<") {
    const start = ++i;
    while (i < src.length && src[i] !== ">" && src[i] !== "\n") {
      if (src[i] === "\\" && i + 1 < src.length) i++;
      i++;
    }
    if (src[i] !== ">") return null;
    url = src.slice(start, i);
    i++;
  } else {
    let depth = 0;
    while (i < src.length) {
      const c = src[i];
      if (c === "\\" && i + 1 < src.length) {
        url += src[i + 1];
        i += 2;
        continue;
      }
      if (/\s/.test(c)) break;
      if (c === "(") depth++;
      else if (c === ")") {
        if (depth === 0) break;
        depth--;
      }
      url += c;
      i++;
    }
  }
  const ws = i;
  while (i < src.length && /\s/.test(src[i])) i++;
  let title = "";
  if (src[i] === '"' || src[i] === "'" || (src[i] === "(" && i > ws)) {
    const close = src[i] === "(" ? ")" : src[i];
    let j = i + 1;
    while (j < src.length && src[j] !== close) {
      if (src[j] === "\\" && j + 1 < src.length) j++;
      j++;
    }
    if (j < src.length) {
      title = decodeEntities(unescapeMd(src.slice(i + 1, j)));
      i = j + 1;
      while (i < src.length && /\s/.test(src[i])) i++;
    }
  }
  if (src[i] !== ")") return null;
  return { url: decodeEntities(unescapeMd(url)), title, end: i + 1 };
}

function inline(src: string, opts: MarkdownOptions): string {
  let out = "";
  let i = 0;
  while (i < src.length) {
    const ch = src[i];
    if (ch === "\\" && i + 1 < src.length && /[\\`*_{}\[\]()#+\-.!|~<>]/.test(src[i + 1])) {
      out += escCode(src[i + 1]);
      i += 2;
      continue;
    }
    if (ch === "`") {
      let run = 1;
      while (src[i + run] === "`") run++;
      const close = src.indexOf("`".repeat(run), i + run);
      if (close >= 0) {
        let body = src.slice(i + run, close).replace(/\n/g, " ");
        if (body.startsWith(" ") && body.endsWith(" ") && /[^ ]/.test(body)) body = body.slice(1, -1);
        out += `<code>${escCode(body)}</code>`;
        i = close + run;
        continue;
      }
      out += escCode("`".repeat(run));
      i += run;
      continue;
    }
    if (ch === "!" && src[i + 1] === "[") {
      const close = findBracket(src, i + 1);
      if (close > 0 && src[close + 1] === "(") {
        const dest = parseDestination(src, close + 1);
        if (dest) {
          const label = plainLabel(src.slice(i + 2, close));
          const to = resolveImage(dest.url, opts);
          if (to) {
            out += `<img src="${escAttr(to)}" alt="${escAttr(label)}"${dest.title ? ` title="${escAttr(dest.title)}"` : ""}>`;
          } else {
            out += escCode(label);
          }
          i = dest.end;
          continue;
        }
      }
    }
    if (ch === "[") {
      const close = findBracket(src, i);
      if (close > 0 && src[close + 1] === "(") {
        const dest = parseDestination(src, close + 1);
        if (dest) {
          const label = inline(src.slice(i + 1, close), opts);
          const to = resolveLink(dest.url, opts);
          out += to
            ? `<a href="${escAttr(to)}"${dest.title ? ` title="${escAttr(dest.title)}"` : ""} target="_blank" rel="noopener">${label}</a>`
            : label;
          i = dest.end;
          continue;
        }
      }
    }
    if (ch === "<") {
      const rest = src.slice(i);
      if (rest.startsWith("<!--")) {
        const end = rest.indexOf("-->");
        if (end >= 0) {
          i += end + 3;
          continue;
        }
      }
      const auto = /^<([a-zA-Z][a-zA-Z0-9+.-]{1,31}:[^\s<>]+)>/.exec(rest);
      if (auto) {
        const to = resolveLink(auto[1], opts);
        out += to ? `<a href="${escAttr(to)}" target="_blank" rel="noopener">${escCode(auto[1])}</a>` : escCode(auto[0]);
        i += auto[0].length;
        continue;
      }
      const mail = /^<([A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,})>/.exec(rest);
      if (mail) {
        const to = resolveLink(`mailto:${mail[1]}`, opts);
        out += to ? `<a href="${escAttr(to)}" target="_blank" rel="noopener">${escCode(mail[1])}</a>` : escCode(mail[0]);
        i += mail[0].length;
        continue;
      }
      const tag = /^<\/?[A-Za-z][^>]*>/.exec(rest);
      if (tag) {
        out += sanitizeTag(tag[0], opts);
        i += tag[0].length;
        continue;
      }
      out += "&lt;";
      i++;
      continue;
    }
    if (ch === "&") {
      const ent = /^&(?:#\d+|#x[0-9a-f]+|[a-z][a-z0-9]+);/i.exec(src.slice(i));
      if (ent) {
        out += ent[0];
        i += ent[0].length;
      } else {
        out += "&amp;";
        i++;
      }
      continue;
    }
    if (ch === "\n") {
      out += "<br>";
      i++;
      continue;
    }
    if (ch === "~" && src[i + 1] === "~") {
      const close = findClose(src, i + 2, "~~");
      if (close > i + 2) {
        out += `<del>${inline(src.slice(i + 2, close), opts)}</del>`;
        i = close + 2;
        continue;
      }
    }
    if ((ch === "*" || ch === "_") && src[i + 1] === ch) {
      const marker = ch + ch;
      if (ch !== "_" || i === 0 || !/\w/.test(src[i - 1])) {
        const close = findClose(src, i + 2, marker);
        if (close > i + 2) {
          out += `<strong>${inline(src.slice(i + 2, close), opts)}</strong>`;
          i = close + 2;
          continue;
        }
      }
    }
    if (ch === "*" || ch === "_") {
      const boundary = ch === "*" || i === 0 || !/\w/.test(src[i - 1]);
      if (boundary && i + 1 < src.length && !/\s/.test(src[i + 1])) {
        const close = findClose(src, i + 1, ch);
        if (close > i + 1 && !/\s/.test(src[close - 1])) {
          out += `<em>${inline(src.slice(i + 1, close), opts)}</em>`;
          i = close + 1;
          continue;
        }
      }
    }
    if (ch === ">") {
      out += "&gt;";
      i++;
      continue;
    }
    out += ch;
    i++;
  }
  return out;
}

interface ListLine {
  ordered: boolean;
  indent: number;
  contentIndent: number;
  content: string;
  num: number;
}

function matchListLine(line: string): ListLine | null {
  const m = /^( {0,3})(?:([-+*])|(\d{1,9})([.)]))([ \t]+)(.*)$/.exec(line);
  if (!m) return null;
  const ordered = m[3] !== undefined;
  const marker = ordered ? `${m[3]}${m[4]}` : m[2];
  const spaces = m[5].replace(/\t/g, "    ");
  return {
    ordered,
    indent: m[1].length,
    contentIndent: m[1].length + marker.length + Math.min(spaces.length, 4),
    content: spaces.length > 4 ? " ".repeat(spaces.length - 4) + m[6] : m[6],
    num: ordered ? Number(m[3]) : 1,
  };
}

function hrLine(line: string): boolean {
  return /^ {0,3}(?:(?:\*[ \t]*){3,}|(?:-[ \t]*){3,}|(?:_[ \t]*){3,})$/.test(line);
}

function rawHtmlStart(line: string): boolean {
  const t = line.replace(/^ {0,3}/, "");
  if (!t.startsWith("<")) return false;
  if (t.startsWith("<!--")) return true;
  if (/^<[A-Za-z][A-Za-z0-9+.-]{1,31}:[^\s<>]+>/.test(t)) return false;
  if (/^<[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}>/.test(t)) return false;
  return /^<\/?[A-Za-z][\w:-]*(?=[\s/>]|$)/.test(t);
}

function splitRow(line: string): string[] {
  let s = line.trim();
  if (s.startsWith("|")) s = s.slice(1);
  if (s.endsWith("|") && !s.endsWith("\\|")) s = s.slice(0, -1);
  const cells: string[] = [];
  let cur = "";
  for (let i = 0; i < s.length; i++) {
    if (s[i] === "\\" && s[i + 1] === "|") {
      cur += "\\|";
      i++;
    } else if (s[i] === "|") {
      cells.push(cur.trim());
      cur = "";
    } else cur += s[i];
  }
  cells.push(cur.trim());
  return cells;
}

function tableStart(lines: string[], i: number): boolean {
  if (i + 1 >= lines.length || !lines[i].includes("|")) return false;
  const head = splitRow(lines[i]);
  const sep = splitRow(lines[i + 1]);
  if (!head.length || sep.length < head.length || !sep.every((x) => /^:?-{3,}:?$/.test(x))) return false;
  return true;
}

function isBlockStart(lines: string[], i: number): boolean {
  const line = lines[i];
  if (!line.trim()) return true;
  if (/^ {0,3}(`{3,}|~{3,})/.test(line)) return true;
  if (/^ {0,3}#{1,6}(?:[ \t]|$)/.test(line)) return true;
  if (hrLine(line)) return true;
  if (/^ {0,3}>/.test(line)) return true;
  if (rawHtmlStart(line)) return true;
  if (matchListLine(line)) return true;
  if (tableStart(lines, i)) return true;
  return false;
}

function fenceBlock(lines: string[], start: number, opts: MarkdownOptions): { html: string; next: number } {
  const open = /^ {0,3}(`{3,}|~{3,})(.*)$/.exec(lines[start])!;
  const char = open[1][0];
  const len = open[1].length;
  const lang = open[2].trim().split(/\s+/)[0];
  const closeRe = new RegExp(`^ {0,3}${char === "`" ? "`" : "~"}{${len},}\\s*$`);
  let i = start + 1;
  const body: string[] = [];
  while (i < lines.length && !closeRe.test(lines[i])) {
    body.push(lines[i]);
    i++;
  }
  if (i < lines.length) i++;
  const cls = lang ? ` class="language-${escAttr(lang.replace(/[^A-Za-z0-9_+-]/g, ""))}"` : "";
  return { html: `<pre><code${cls}>${escCode(body.join("\n"))}</code></pre>`, next: i };
}

function listBlock(lines: string[], start: number, opts: MarkdownOptions): { html: string; next: number } {
  const first = matchListLine(lines[start])!;
  const ordered = first.ordered;
  const base = first.indent;
  const startNum = first.num;
  const items: string[] = [];
  let loose = false;
  let i = start;
  while (i < lines.length) {
    const m = matchListLine(lines[i]);
    if (!m || m.indent !== base || m.ordered !== ordered) break;
    const contentIndent = m.contentIndent;
    const body = [m.content];
    i++;
    while (i < lines.length) {
      const line = lines[i];
      if (!line.trim()) {
        let j = i;
        while (j < lines.length && !lines[j].trim()) j++;
        if (j >= lines.length) {
          i = j;
          break;
        }
        const nextIndent = /^[ \t]*/.exec(lines[j])![0].replace(/\t/g, "    ").length;
        if (nextIndent >= contentIndent) {
          body.push("");
          loose = true;
          i++;
          continue;
        }
        const nextItem = matchListLine(lines[j]);
        if (nextItem && nextItem.indent === base && nextItem.ordered === ordered) {
          loose = true;
          i = j;
          break;
        }
        i = j;
        break;
      }
      const indent = /^[ \t]*/.exec(line)![0].replace(/\t/g, "    ").length;
      if (indent >= contentIndent) {
        body.push(line.replace(/\t/g, "    ").slice(contentIndent));
        i++;
        continue;
      }
      const nextItem = matchListLine(line);
      if (nextItem && nextItem.indent === base) break;
      if (isBlockStart(lines, i)) break;
      body.push(line.trimStart());
      i++;
    }
    items.push(body.join("\n"));
  }
  let taskList = false;
  const rendered = items.map((raw) => {
    let body = raw;
    let task: { checked: boolean } | null = null;
    const check = /^\[([ xX])\]\s+/.exec(body);
    if (check) {
      task = { checked: check[1].toLowerCase() === "x" };
      taskList = true;
      body = body.slice(check[0].length);
    }
    let html = parseLines(body.split("\n"), opts);
    if (!loose) {
      if (html.startsWith("<p>")) {
        const end = html.indexOf("</p>");
        if (end >= 0) html = html.slice(3, end) + html.slice(end + 4);
      }
    }
    if (task) html = `<input type="checkbox" disabled${task.checked ? " checked" : ""}> ${html}`;
    return `<li${task ? ' class="task-list-item"' : ""}>${html}</li>`;
  });
  const tag = ordered ? "ol" : "ul";
  const startAttr = ordered && startNum !== 1 ? ` start="${startNum}"` : "";
  const cls = taskList ? ' class="contains-task-list"' : "";
  return { html: `<${tag}${startAttr}${cls}>\n${rendered.join("\n")}\n</${tag}>`, next: i };
}

function tableBlock(lines: string[], start: number, opts: MarkdownOptions): { html: string; next: number } {
  const head = splitRow(lines[start]);
  const sep = splitRow(lines[start + 1]);
  const align = sep.map((x) => (x.startsWith(":") && x.endsWith(":") ? "center" : x.endsWith(":") ? "right" : x.startsWith(":") ? "left" : ""));
  let i = start + 2;
  const rows: string[][] = [];
  while (i < lines.length && lines[i].trim() && lines[i].includes("|") && !/^ {0,3}(`{3,}|~{3,})/.test(lines[i]) && !/^ {0,3}#{1,6}(?:[ \t]|$)/.test(lines[i])) {
    rows.push(splitRow(lines[i]));
    i++;
  }
  const cell = (tag: string, text: string, n: number) => {
    const a = align[n] ? ` style="text-align:${align[n]}"` : "";
    return `<${tag}${a}>${inline((text ?? "").trim(), opts)}</${tag}>`;
  };
  const widths = Array.from({ length: head.length }, (_, n) => n);
  const thead = `<thead><tr>${widths.map((n) => cell("th", head[n] ?? "", n)).join("")}</tr></thead>`;
  const tbody = rows.length ? `<tbody>${rows.map((r) => `<tr>${widths.map((n) => cell("td", r[n] ?? "", n)).join("")}</tr>`).join("")}</tbody>` : "";
  return { html: `<table>${thead}${tbody}</table>`, next: i };
}

function parseLines(lines: string[], opts: MarkdownOptions): string {
  const out: string[] = [];
  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    if (!line.trim()) {
      i++;
      continue;
    }
    if (/^ {0,3}(`{3,}|~{3,})/.test(line)) {
      const block = fenceBlock(lines, i, opts);
      out.push(block.html);
      i = block.next;
      continue;
    }
    if (/^ {4}/.test(line)) {
      const body: string[] = [];
      while (i < lines.length && (lines[i].trim() === "" || /^ {4}/.test(lines[i]))) {
        body.push(lines[i].trim() === "" ? "" : lines[i].slice(4));
        i++;
      }
      while (body.length && body[body.length - 1] === "") body.pop();
      out.push(`<pre><code>${escCode(body.join("\n"))}</code></pre>`);
      continue;
    }
    const heading = /^ {0,3}(#{1,6})(?:[ \t]+(.*))?$/.exec(line);
    if (heading) {
      const level = heading[1].length;
      const text = (heading[2] ?? "").replace(/[ \t]+#+[ \t]*$/, "").trim();
      out.push(`<h${level}>${inline(text, opts)}</h${level}>`);
      i++;
      continue;
    }
    if (hrLine(line)) {
      out.push("<hr>");
      i++;
      continue;
    }
    if (/^ {0,3}>/.test(line)) {
      const inner: string[] = [];
      while (i < lines.length && /^ {0,3}>/.test(lines[i])) {
        inner.push(lines[i].replace(/^ {0,3}> ?/, ""));
        i++;
      }
      out.push(`<blockquote>\n${parseLines(inner, opts)}\n</blockquote>`);
      continue;
    }
    if (rawHtmlStart(line)) {
      const raw: string[] = [];
      while (i < lines.length && lines[i].trim()) {
        raw.push(lines[i]);
        i++;
      }
      out.push(sanitizeHtml(raw.join("\n"), opts));
      continue;
    }
    if (matchListLine(line)) {
      const block = listBlock(lines, i, opts);
      out.push(block.html);
      i = block.next;
      continue;
    }
    if (tableStart(lines, i)) {
      const block = tableBlock(lines, i, opts);
      out.push(block.html);
      i = block.next;
      continue;
    }
    if (i + 1 < lines.length && /^ {0,3}(=+|-+)\s*$/.test(lines[i + 1])) {
      const level = lines[i + 1].trim()[0] === "=" ? 1 : 2;
      out.push(`<h${level}>${inline(line.trim(), opts)}</h${level}>`);
      i += 2;
      continue;
    }
    const para: string[] = [];
    while (i < lines.length && lines[i].trim()) {
      if (para.length && isBlockStart(lines, i)) break;
      para.push(lines[i].trim());
      i++;
    }
    out.push(`<p>${inline(para.join("\n"), opts)}</p>`);
  }
  return out.join("\n");
}

export function markdown(src: string, opts: MarkdownOptions = {}): string {
  return parseLines(src.replace(/\r\n?/g, "\n").replace(/\t/g, "    ").split("\n"), opts);
}
