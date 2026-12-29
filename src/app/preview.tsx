import { motion } from "motion/react";
import { useEffect, useMemo, useState } from "react";
import { fmt, PROFILE_README, readme, render, SITE_URL, type Config, type Data } from "../render";
import { esc } from "../render/kit";
import { store } from "./data";
import { markdown } from "./markdown";
import type { Dict } from "./i18n";
import { IconButton, Segmented, spring } from "./ui";

// The README as GitHub would show it. The page is made of the very files that get installed, and it lives in a
// frame of its own that runs no scripts, so a setup from a shared link cannot do anything here.

export interface Listing {
  dirs: string[];
  files: string[];
}

const CSS = `
:root{--bg:#fff;--soft:#f6f8fa;--line:#d1d9e0;--text:#1f2328;--mute:#59636e;--link:#0969da;--mark:#fd8c73}
.dark{--bg:#0d1117;--soft:#151b23;--line:#3d444d;--text:#f0f6fc;--mute:#9198a1;--link:#4493f8;--mark:#f78166;color-scheme:dark}
*{box-sizing:border-box}
html{background:var(--bg)}
body{margin:0;background:var(--bg);color:var(--text);font:14px/1.5 -apple-system,BlinkMacSystemFont,"Segoe UI","Noto Sans",Helvetica,Arial,sans-serif;overflow-wrap:anywhere}
a{color:var(--link)}
.bar{background:var(--soft);border-bottom:1px solid var(--line);padding:16px 24px 0}
.path{font-size:16px;margin-bottom:12px}
.path b{font-weight:600}
.tag{display:inline-block;border:1px solid var(--line);border-radius:20px;padding:0 8px;margin-left:8px;color:var(--mute);font-size:12px;line-height:20px;vertical-align:1px}
.tabs{display:flex;gap:8px;overflow:hidden}
.tabs>span{padding:8px 8px 10px;white-space:nowrap}
.tabs .on{font-weight:600;border-bottom:2px solid var(--mark)}
.page{display:grid;grid-template-columns:minmax(0,1fr) 296px;gap:24px;max-width:1280px;margin:0 auto;padding:24px 32px 64px}
.page.person{grid-template-columns:296px minmax(0,1fr)}
.box{border:1px solid var(--line);border-radius:6px;margin-bottom:16px}
.row{display:flex;gap:10px;padding:9px 16px;border-top:1px solid var(--line)}
.row:first-child{border-top:0}
.row.top{background:var(--soft);border-radius:6px 6px 0 0;font-weight:600}
.row svg{flex:none;margin-top:2px;fill:var(--mute)}
.head{padding:10px 16px 0;border-bottom:1px solid var(--line)}
.head span{display:inline-block;padding:0 8px 8px;font-weight:600;border-bottom:2px solid var(--mark)}
.person .head{border:0;padding:16px 24px 0;font:12px ui-monospace,SFMono-Regular,Menlo,Consolas,monospace}
.person .head span{border:0;padding:0;font-weight:400}
.md{padding:32px;font-size:16px;line-height:1.5}
.person .md{padding:24px}
.md>:last-child{margin-bottom:0}
.md [align="center"]{text-align:center}
.md [align="left"]{text-align:left}
.md [align="right"]{text-align:right}
.md p{margin:0 0 16px}
.md img{max-width:100%;vertical-align:middle;background:transparent}
.md img[align=top]{vertical-align:top}
.md a{color:var(--link);text-decoration:none}
.md a:hover{text-decoration:underline}
.md strong{font-weight:600}
.md h1,.md h2,.md h3,.md h4,.md h5,.md h6{margin:24px 0 16px;font-weight:600;line-height:1.25}
.md h1{font-size:2em;padding-bottom:.3em;border-bottom:1px solid var(--line)}
.md h2{font-size:1.5em;padding-bottom:.3em;border-bottom:1px solid var(--line)}
.md h3{font-size:1.25em}
.md h4{font-size:1em}
.md h5{font-size:.875em}
.md h6{font-size:.85em;color:var(--mute)}
.md ul,.md ol{margin:0 0 16px;padding-left:2em}
.md li+li{margin-top:.25em}
.md li>p{margin:8px 0}
.md li>p:first-child{margin-top:0}
.md li>p:last-child{margin-bottom:0}
.md ul ul,.md ul ol,.md ol ul,.md ol ol{margin:4px 0 0}
.md .contains-task-list{padding-left:1.6em;list-style:none}
.md .task-list-item>input[type="checkbox"]{margin:0 .35em .2em -1.35em;vertical-align:middle;accent-color:var(--link)}
.md code{font:85% ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;padding:.2em .4em;border-radius:6px;background:var(--soft)}
.md pre{margin:0 0 16px;padding:16px;overflow:auto;border-radius:6px;background:var(--soft);font:13.6px/1.45 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;text-align:left}
.md pre code{padding:0;border-radius:0;background:transparent;font:inherit;white-space:pre}
.md blockquote{margin:0 0 16px;padding:0 1em;color:var(--mute);border-left:.25em solid var(--line)}
.md blockquote>:last-child{margin-bottom:0}
.md hr{height:.25em;margin:24px 0;padding:0;border:0;background:var(--line)}
.md table{display:block;width:max-content;max-width:100%;overflow:auto;margin:0 0 16px;border-spacing:0;border-collapse:collapse;font-size:14px}
.md th,.md td{padding:6px 13px;border:1px solid var(--line)}
.md th{font-weight:600}
.md tr:nth-child(2n) td{background:color-mix(in srgb,var(--soft) 55%,transparent)}
.md details{margin:16px 0 0}
.md summary{cursor:pointer;font-weight:600;padding:4px 0;line-height:1.5}
.md summary::marker{color:var(--mute)}
.md details[open]>summary{margin-bottom:8px}
.md details> :last-child{margin-bottom:0}
.md del{color:var(--mute)}
.md kbd{padding:3px 5px;font:11px ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;line-height:10px;border:1px solid var(--line);border-radius:6px;box-shadow:inset 0 -1px 0 var(--line)}
h2{margin:0 0 12px;font-size:16px;font-weight:600}
aside p{margin:0 0 12px}
aside .mute,.mute{color:var(--mute)}
.topics{display:flex;flex-wrap:wrap;gap:6px;margin-bottom:12px}
.topics span{padding:0 10px;border-radius:20px;background:color-mix(in srgb,var(--link) 14%,transparent);color:var(--link);font-size:12px;font-weight:500;line-height:22px}
.part{padding-bottom:16px;margin-bottom:16px;border-bottom:1px solid var(--line)}
.part:last-child{border:0}
.langs{display:flex;flex-wrap:wrap;gap:4px 14px;font-size:12px}
.face{display:block;width:100%;max-width:296px;aspect-ratio:1;border:1px solid var(--line);border-radius:50%;background:var(--soft);object-fit:cover}
.name{margin:16px 0 0;font-size:24px;line-height:1.25;font-weight:600}
.login{color:var(--mute);font-size:20px;font-weight:300}
.pins{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:16px}
.pins .box{margin:0;padding:16px}
.pins b{color:var(--link)}
.pins p{margin:8px 0;font-size:12px;color:var(--mute)}
@media(max-width:767px){
.page,.page.person{display:block;padding:16px}
.bar{padding:12px 16px 0}
.md,.person .md{padding:16px}
.person aside{display:flex;align-items:center;gap:16px;flex-wrap:wrap;margin-bottom:16px}
.person .face{width:80px}
.person .name{margin:0}
.person aside>p{width:100%;margin:0}
.pins{grid-template-columns:minmax(0,1fr)}
}`;

const FOLDER = '<svg width="16" height="16" viewBox="0 0 16 16"><path d="M1.75 1A1.75 1.75 0 0 0 0 2.75v10.5C0 14.2.8 15 1.75 15h12.5A1.75 1.75 0 0 0 16 13.25v-8.5A1.75 1.75 0 0 0 14.25 3H7.5L6.1 1.5A1.7 1.7 0 0 0 4.9 1z"/></svg>';
const FILE = '<svg width="16" height="16" viewBox="0 0 16 16"><path fill-rule="evenodd" d="M3.75 0h5.6L14 4.65v9.6A1.75 1.75 0 0 1 12.25 16h-8.5A1.75 1.75 0 0 1 2 14.25V1.75C2 .8 2.8 0 3.75 0zm0 1.5a.25.25 0 0 0-.25.25v12.5c0 .14.1.25.25.25h8.5a.25.25 0 0 0 .25-.25V6H9.25A1.25 1.25 0 0 1 8 4.75V1.5z"/></svg>';

const mark = (list: [string, string | number][]) => `<div class="tabs">${list.map(([name, n], k) => `<span${k ? "" : ' class="on"'}>${name}${n === "" ? "" : ` <span class="tag">${n}</span>`}</span>`).join("")}</div>`;

function repoPage(c: Config, d: Data, body: string, list: Listing | null, secret: boolean) {
  const r = d.repo;
  const dirs = [...new Set([".github", ".readme", ...(list?.dirs ?? [])])].sort();
  const files = [...new Set([...(list?.files ?? []), "README.md"])].sort((a, b) => a.localeCompare(b));
  const row = (icon: string, name: string) => `<div class="row">${icon}<span>${esc(name)}</span></div>`;
  const total = d.languages.reduce((a, [, v]) => a + v, 0) || 1;
  const parts = [
    `<h2>About</h2>${r?.description ? `<p>${esc(r.description)}</p>` : ""}${r?.homepage && /^https?:/i.test(r.homepage) ? `<p><a href="${esc(r.homepage)}" target="_blank" rel="noopener">${esc(r.homepage)}</a></p>` : ""}` +
      `<div class="topics">${(r?.topics ?? []).map((x) => `<span>${esc(x)}</span>`).join("")}</div>` +
      `<p class="mute">${[r?.license && `${esc(r.license)} license`, `${fmt(d.stars)} stars`, `${fmt(r?.watchers ?? 0)} watching`, `${fmt(r?.forks ?? 0)} forks`].filter(Boolean).join("<br>")}</p>`,
    r?.release ? `<h2>Releases</h2><p><b>${esc(r.release.tag)}</b> <span class="tag">Latest</span></p>` : "",
    d.languages.length ? `<h2>Languages</h2><div class="langs">${d.languages.slice(0, 7).map(([n, v]) => `<span><b>${esc(n)}</b> <span class="mute">${((100 * v) / total).toFixed(1)}%</span></span>`).join("")}</div>` : "",
  ].filter(Boolean);
  return (
    `<div class="bar"><div class="path">${esc(c.login)} / <b>${esc(c.repoName ?? "")}</b><span class="tag">${secret ? "Private" : "Public"}</span></div>${mark([["Code", ""], ["Issues", fmt(r?.issues ?? 0)], ["Pull requests", ""], ["Actions", ""]])}</div>` +
    `<div class="page"><main><div class="box"><div class="row top">${esc(r?.branch || "main")}</div>${dirs.map((x) => row(FOLDER, x)).join("")}${files.map((x) => row(FILE, x)).join("")}</div>` +
    `<div class="box"><div class="head"><span>README</span></div><div class="md">${body}</div></div></main>` +
    `<aside>${parts.map((x) => `<div class="part">${x}</div>`).join("")}</aside></div>`
  );
}

function profilePage(c: Config, d: Data, body: string, avatar: string | null) {
  const org = c.kind === "org";
  const pins = d.pins.slice(0, 6).map((r) => `<div class="box"><b>${esc(r.name)}</b><span class="tag">Public</span><p>${esc(r.text)}</p><span class="mute">${[r.language && esc(r.language), `${fmt(r.stars)} stars`].filter(Boolean).join(" · ")}</span></div>`);
  return (
    `<div class="bar">${mark([["Overview", ""], ["Repositories", fmt(d.repos)], ["Projects", ""], ["Packages", ""]])}</div>` +
    `<div class="page person"><aside>${avatar ? `<img class="face" src="${esc(avatar)}" alt="">` : '<div class="face"></div>'}<div class="name">${esc(c.login)}</div><p class="mute"><b>${fmt(d.followers)}</b> followers</p></aside>` +
    `<main><div class="box"><div class="head"><span>${org ? "README.md" : `${esc(c.login)} / README.md`}</span></div><div class="md">${body}</div></div>` +
    (pins.length ? `<h2>Popular repositories</h2><div class="pins">${pins.join("")}</div>` : "") +
    "</main></div>"
  );
}

export function RepoPreview({ config, data, avatar, listing, secret, dark: start, onClose, t }: { config: Config; data: Data; avatar: string | null; listing: Listing | null; secret: boolean; dark: boolean; onClose: () => void; t: Dict }) {
  const [dark, setDark] = useState(start);
  const [size, setSize] = useState<"wide" | "phone">("wide");
  const made = useMemo(() => {
    const files = render(config, data, store, avatar, undefined, true);
    return { files, md: readme(config, data, files) };
  }, [config, data, avatar]);
  const [urls, setUrls] = useState<Map<string, string>>(new Map());
  useEffect(() => {
    const next = new Map(Object.entries(made.files).map(([path, svg]) => [path.split("/").pop()!, URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" }))]));
    setUrls(next);
    return () => next.forEach((url) => URL.revokeObjectURL(url));
  }, [made]);
  const html = useMemo(() => {
    if (!urls.size) return "";
    const file = (path: string) => urls.get(path.split("/").pop()!) ?? "";
    const repo = config.mode === "repo";
    // The pages behind the copy buttons and the galleries are opened from here instead of the live site.
    const link = (url: string) => {
      const own = url.startsWith(SITE_URL) ? url.slice(SITE_URL.length) : "";
      if (own.startsWith("view.html#")) {
        const [uid, name] = own.slice("view.html#".length).split("&");
        return `${new URL("view.html", document.baseURI)}#${uid}&${encodeURIComponent(file(decodeURIComponent(name).replace("-light.", dark ? "-dark." : "-light.")))}`;
      }
      if (own.startsWith("copy.html#")) return new URL(own, document.baseURI).href;
      if (/^(https?:|mailto:)/i.test(url)) return url;
      return /^[a-z][a-z0-9+.-]*:/i.test(url) ? null : `https://github.com/${config.login}/${repo ? config.repoName : PROFILE_README(config)}/blob/HEAD/${url.replace(/^\.?\//, "")}`;
    };
    const image = (url: string) => {
      if (/^(https?:|blob:|data:image\/)/i.test(url)) return url;
      if (/^[a-z][a-z0-9+.-]*:/i.test(url) || url.startsWith("#")) return null;
      return `https://raw.githubusercontent.com/${config.login}/${repo ? config.repoName : PROFILE_README(config)}/HEAD/${url.replace(/^\.?\//, "")}`;
    };
    const body = markdown(made.md, { pic: (pair) => file(pair.split("|")[dark ? 0 : 1]), link, image });
    return `<!doctype html><html class="${dark ? "dark" : ""}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><style>${CSS}</style></head><body>${repo ? repoPage(config, data, body, listing, secret) : profilePage(config, data, body, avatar)}</body></html>`;
  }, [urls, made, dark, config, data, avatar, listing, secret]);
  return (
    <motion.div className="scrim preview-scrim" onClick={onClose} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
      <motion.section className="preview" role="dialog" aria-modal="true" aria-label={t.previewTitle} onClick={(e) => e.stopPropagation()} initial={{ y: 40, scale: 0.97 }} animate={{ y: 0, scale: 1 }} exit={{ y: 40, opacity: 0 }} transition={spring}>
        <header className="preview-head">
          <div className="preview-title">
            <h2>{t.previewTitle}</h2>
            <span>{`github.com/${config.login}${config.mode === "repo" ? `/${config.repoName}` : ""}`}</span>
          </div>
          <Segmented value={size} onChange={setSize} options={[["wide", t.previewWide], ["phone", t.previewPhone]]} />
          <IconButton icon={dark ? "dark_mode" : "light_mode"} title={t.theme} onClick={() => setDark(!dark)} />
          <IconButton icon="close" title={t.close} onClick={onClose} />
        </header>
        <div className={`preview-stage ${size}`}>
          <iframe title={t.previewTitle} sandbox="allow-same-origin allow-popups allow-popups-to-escape-sandbox" srcDoc={html} />
        </div>
      </motion.section>
    </motion.div>
  );
}
