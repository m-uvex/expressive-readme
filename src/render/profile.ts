// Reading an existing profile README. An Expressive Readme keeps its setup in profile.json and opens exactly as saved;
// any other README is read for the parts that can be recognised, and everything stays editable.
import { clean, short } from "./repo";
import type { Config, Item, RepoCard, Social } from "./types";

export interface ProfileParts {
  greeting?: string;
  name?: string;
  subtitle?: string;
  about?: Item[];
  stack?: Item[];
  socials?: Social[];
}

export function savedConfig(text: string | null | undefined): Config | null {
  try {
    const c = text ? JSON.parse(text) : null;
    return c && (c.hero || Array.isArray(c.cards)) && typeof c.login === "string" && c.mode !== "repo" ? (c as Config) : null;
  } catch {
    return null;
  }
}

const EMOJI = /[\p{Extended_Pictographic}️‍]/gu;
const plain = (s: string) => clean(s).replace(/&[a-z]+;/gi, " ").replace(EMOJI, "").replace(/\s+/g, " ").trim();

const ABOUT_ICONS: [RegExp, string][] = [
  [/\b(work|job|build|mak)/i, "work"],
  [/\b(learn|stud|university|school)/i, "school"],
  [/\b(collab|team|together)/i, "handshake"],
  [/\b(mail|contact|reach)|@/i, "mail"],
  [/\b(ask|help|question)/i, "help"],
  [/\b(fun|hobby|love|enjoy)/i, "mood"],
  [/\b(pronoun|i am|i'm)/i, "person"],
];

const HOSTS: [RegExp, string][] = [
  [/(^|\.)(x|twitter)\.com$/, "brand:x"],
  [/(^|\.)linkedin\.com$/, "work"],
  [/(^|\.)discord(app)?\.(com|gg)$/, "brand:discord"],
  [/^t\.me$/, "brand:telegram"],
  [/(^|\.)youtube\.com$|^youtu\.be$/, "brand:youtube"],
  [/(^|\.)instagram\.com$/, "brand:instagram"],
  [/(^|\.)twitch\.tv$/, "brand:twitch"],
  [/(^|\.)reddit\.com$/, "brand:reddit"],
  [/(^|\.)medium\.com$/, "brand:medium"],
  [/^dev\.to$/, "brand:devdotto"],
  [/(^|\.)stackoverflow\.com$/, "brand:stackoverflow"],
  [/(^|\.)bsky\.app$/, "brand:bluesky"],
  [/(^|\.)mastodon\./, "brand:mastodon"],
];

const SLUGS: Record<string, string> = {
  js: "javascript", ts: "typescript", py: "python", rs: "rust", cpp: "cplusplus", cs: "dotnet", nodejs: "nodedotjs", node: "nodedotjs",
  html: "html5", vue: "vuedotjs", next: "nextdotjs", nextjs: "nextdotjs", tailwind: "tailwindcss", postgres: "postgresql", java: "openjdk",
};

const NAMES: Record<string, string> = {
  javascript: "JavaScript", typescript: "TypeScript", python: "Python", rust: "Rust", cplusplus: "C++", dotnet: ".NET", nodedotjs: "Node.js",
  html5: "HTML", css: "CSS", vuedotjs: "Vue", nextdotjs: "Next.js", tailwindcss: "Tailwind CSS", postgresql: "PostgreSQL", openjdk: "Java",
};

function stackFrom(md: string): Item[] {
  const found = new Map<string, string>();
  const add = (raw: string, label?: string) => {
    const key = raw.toLowerCase().replace(/[^a-z0-9]/g, "");
    if (!key) return;
    const slug = SLUGS[key] ?? key;
    const name = label || NAMES[slug] || raw.charAt(0).toUpperCase() + raw.slice(1);
    if (!found.has(slug)) found.set(slug, name);
  };
  for (const m of md.matchAll(/skillicons\.dev\/icons\?[^)"'\s]*?i=([a-z0-9,]+)/gi)) for (const x of m[1].split(",")) add(x);
  for (const m of md.matchAll(/img\.shields\.io\/badge\/([^?)"'\s]+)\?([^)"'\s]*)/gi)) {
    const logo = /(?:^|[&;])logo=([^&]+)/i.exec(m[2])?.[1];
    if (!logo || logo.startsWith("data:")) continue;
    let label = m[1].split("-")[0];
    try {
      label = decodeURIComponent(label).replace(/_/g, " ").trim();
    } catch {}
    add(decodeURIComponent(logo.replace(/\+/g, " ")), label || undefined);
  }
  return [...found].slice(0, 14).map(([slug, label]) => ({ icon: `brand:${slug}`, label }));
}

function socialsFrom(md: string): Social[] {
  const out: Social[] = [];
  const seen = new Set<string>();
  for (const m of md.matchAll(/(?:\]\(|href=["'])((?:https?:\/\/|mailto:)[^)"'\s]+)/gi)) {
    const url = m[1];
    let icon = "";
    if (url.startsWith("mailto:")) icon = "mail";
    else {
      try {
        const host = new URL(url).hostname.replace(/^www\./, "");
        icon = HOSTS.find(([re]) => re.test(host))?.[1] ?? "";
      } catch {}
    }
    if (icon && !seen.has(icon)) {
      seen.add(icon);
      out.push({ icon, url });
    }
  }
  return out.slice(0, 6);
}

export function readProfileReadme(md: string): ProfileParts {
  const parts: ProfileParts = {};
  const body = md.replace(/<!--[\s\S]*?-->/g, "").replace(/(```|~~~)[\s\S]*?\1/g, "");
  const lines = body.split(/\r?\n/);
  const heading = lines.map((l) => /^#{1,3}\s+(.*)$/.exec(l)?.[1] ?? /<h[1-3][^>]*>([\s\S]*?)<\/h[1-3]>/i.exec(l)?.[1]).find(Boolean);
  if (heading) {
    const m = /^(hi|hey|hello|привет)\b.*?\b(?:i['’]?m|i am|my name is|я)\s+(.+?)[\s!.]*$/i.exec(plain(heading));
    if (m) {
      parts.greeting = /привет/i.test(m[1]) ? "Привет, я" : "Hi, I'm";
      parts.name = m[2].split(/\s*[|,–—]\s*/)[0].slice(0, 32);
    }
  }
  const para = lines
    .filter((l) => !/^\s*(#|[-*+]\s|\d+\.\s|\||>|!\[|\[!\[|<(img|a|picture|source)\b)/i.test(l) && !/<h[1-6]/i.test(l))
    .map(plain)
    .find((t) => t.length >= 12 && /\s/.test(t) && !/^https?:/.test(t));
  if (para) parts.subtitle = short(para, 140);
  const about = lines
    .map((l) => /^\s*[-*+]\s+(.*)$/.exec(l)?.[1])
    .filter((x): x is string => !!x && !/^\[?!\[/.test(x))
    .map((x) => short(plain(x), 64))
    .filter((x) => x.length > 3)
    .slice(0, 6)
    .map((label) => ({ icon: ABOUT_ICONS.find(([re]) => re.test(label))?.[1] ?? "star", label }));
  if (about.length) parts.about = about;
  const stack = stackFrom(body);
  if (stack.length) parts.stack = stack;
  const socials = socialsFrom(body);
  if (socials.length) parts.socials = socials;
  return parts;
}

export function applyProfileParts(c: Config, x: ProfileParts): Config {
  const put = (card: RepoCard, data: object): RepoCard => ({ ...card, data: { ...card.data, ...data } as RepoCard["data"] });
  const cards = (c.cards ?? []).map((card) => {
    if (card.type === "hero") {
      const h = card.data as Config["hero"];
      return put(card, { greeting: x.greeting ?? h.greeting, name: x.name ?? "", subtitle: x.subtitle ?? h.subtitle });
    }
    if (card.id === "about" && x.about) return put(card, { groups: [{ title: "", items: x.about }] });
    if (card.id === "stack" && x.stack) return put(card, { groups: [{ title: "", items: x.stack }] });
    if (card.id === "socials" && x.socials) return put(card, { items: x.socials });
    return card;
  });
  return { ...c, cards };
}
