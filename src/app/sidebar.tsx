import { AnimatePresence, motion, Reorder, useDragControls } from "motion/react";
import { useEffect, useMemo, useRef, useState, type PointerEvent, type ReactNode } from "react";
import { CARDS, parseTodo, render, resolveText, type Config, type Data, type Lang, type RepoCard, type Vars } from "../render";
import { DEMO_TODO, hasIcon, loadAllIcons, store } from "./data";
import type { Dict } from "./i18n";
import { fromPreset, libraryFor, SHELVES, type Preset, type Shelf } from "./library";
import { Button, Glyph, IconButton, Segmented, spring } from "./ui";

// The left sidebar. One tab lists what is in the README, the other is the library of cards to add.
export interface OutlineItem {
  id: string;
  icon: string;
  name: string;
  kind?: string; // said under the name when it adds something
  hidden: boolean;
  half?: boolean;
  fixed?: boolean; // cannot be duplicated or removed
}

export interface OutlineActions {
  onPick: (id: string) => void;
  onOrder: (ids: string[]) => void;
  onToggle: (id: string) => void;
  onDuplicate: (id: string) => void;
  onRemove: (id: string) => void;
}

export function Outline({ items, active, t, ...on }: { items: OutlineItem[]; active: string | null; t: Dict } & OutlineActions) {
  return (
    <Reorder.Group axis="y" as="div" className="outline" values={items.map((x) => x.id)} onReorder={on.onOrder}>
      {items.map((x) => (
        <OutlineRow key={x.id} item={x} active={active === x.id} t={t} {...on} />
      ))}
    </Reorder.Group>
  );
}

function OutlineRow({ item, active, t, onPick, onToggle, onDuplicate, onRemove }: { item: OutlineItem; active: boolean; t: Dict } & OutlineActions) {
  const controls = useDragControls();
  const row = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (active) row.current?.scrollIntoView({ block: "nearest" });
  }, [active]);
  return (
    <Reorder.Item ref={row} value={item.id} as="div" className={`outline-row${active ? " on" : ""}${item.hidden ? " off" : ""}`} dragListener={false} dragControls={controls} transition={spring} whileDrag={{ scale: 1.03, zIndex: 5 }}>
      <span className="grip" title={t.move} onPointerDown={(e) => controls.start(e)}>
        <Glyph name="drag_indicator" size={18} />
      </span>
      <button type="button" className="outline-pick" aria-pressed={active} onClick={() => onPick(item.id)}>
        <span className="outline-badge"><Glyph name={item.icon} size={18} /></span>
        <span className="outline-text">
          <span className="outline-name">{item.name}</span>
          {item.kind && <span className="outline-kind">{item.kind}</span>}
        </span>
        {item.half && <Glyph name="splitscreen_right" size={16} className="outline-half" />}
      </button>
      <span className="outline-tools">
        {!item.fixed && <IconButton icon="content_copy" title={t.duplicate} onClick={() => onDuplicate(item.id)} />}
        {!item.fixed && <IconButton icon="delete" title={t.remove} onClick={() => onRemove(item.id)} />}
        <IconButton icon={item.hidden ? "visibility_off" : "visibility"} title={item.hidden ? t.show : t.hide} onClick={() => onToggle(item.id)} />
      </span>
    </Reorder.Item>
  );
}

// Outline entries for the cards of a README.
export function cardItems(cards: RepoCard[], t: Dict, vars: Vars): OutlineItem[] {
  return cards.map((card) => {
    const kind = t.cardTypes[card.type];
    const name = CARDS[card.type].section ? resolveText(card.title ?? "", vars).trim() : "";
    return {
      id: card.id,
      icon: card.look?.icon || CARDS[card.type].icon,
      name: name || kind,
      kind: name && name !== kind ? kind : undefined,
      hidden: !!card.hidden,
      half: card.look?.width === "half",
      fixed: card.type === "hero",
    };
  });
}

type LibraryProps = { config: Config; data: Data; dark: boolean; lang: Lang; t: Dict; onAdd: (card: RepoCard) => void; onDrag: (e: PointerEvent, preset: Preset) => void };

// Every preset drawn with the README's own colours and figures.
function useShots(list: Preset[], config: Config, data: Data, dark: boolean, lang: Lang) {
  const [icons, setIcons] = useState(0);
  useEffect(() => {
    if (list.every((x) => hasIcon(x.icon ?? CARDS[x.type].icon)) && hasIcon("brand:vite")) return;
    loadAllIcons().then(() => setIcons((n) => n + 1)).catch(() => {});
  }, []);
  const shots = useMemo(() => {
    const theme = dark ? "dark" : "light";
    const out: Record<string, string[]> = {};
    for (const preset of list) {
      const card = fromPreset(preset, lang, config.mode);
      // Drawn narrow, so the words are large enough to read at this size.
      if (CARDS[card.type].section) card.look = { ...card.look, width: "half" };
      if (card.type === "tree") card.data = { ...card.data, source: "manual" } as RepoCard["data"];
      // Without the file at hand a roadmap shows the demo one.
      if (preset.id === "todo") card.data = { ...card.data, groups: parseTodo(DEMO_TODO) } as RepoCard["data"];
      const files = render({ ...config, i18n: undefined, motion: false, cards: [card] }, data, store, null, [theme]);
      out[preset.id] = Object.entries(files)
        .filter(([path]) => !path.includes("credit"))
        .map(([, svg]) => URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" })));
    }
    return out;
  }, [list, config.seed, config.scheme, config.iconFill, config.login, config.repoName, data, dark, lang, icons]);
  useEffect(() => () => Object.values(shots).flat().forEach((x) => URL.revokeObjectURL(x)), [shots]);
  return shots;
}

export function Library({ config, data, dark, lang, t, onAdd, onDrag }: LibraryProps) {
  const [shelf, setShelf] = useState<Shelf | "all">("all");
  const [q, setQ] = useState("");
  const list = useMemo(() => libraryFor(config.mode), [config.mode]);
  const shots = useShots(list, config, data, dark, lang);
  const n = lang === "ru" ? 1 : 0;
  const query = q.trim().toLowerCase();
  const found = list.filter((x) => (query ? [...x.name, ...(x.title ?? []), t.cardTypes[x.type]].some((s) => s.toLowerCase().includes(query)) : shelf === "all" || x.shelf === shelf));
  const shelves = SHELVES.filter((s) => found.some((x) => x.shelf === s));
  return (
    <div className="library">
      <label className="search">
        <Glyph name="search" size={20} />
        <input value={q} placeholder={t.librarySearch} onChange={(e) => setQ(e.target.value)} />
        {q && <button type="button" aria-label={t.close} onClick={() => setQ("")}><Glyph name="close" size={18} /></button>}
      </label>
      {!query && (
        <div className="library-shelves">
          {(["all", ...SHELVES] as const).map((s) => (
            <button key={s} type="button" className={`filter-chip${shelf === s ? " on" : ""}`} aria-pressed={shelf === s} onClick={() => setShelf(s)}>{t.shelves[s]}</button>
          ))}
        </div>
      )}
      {!found.length && <p className="note">{t.libraryNone}</p>}
      {shelves.map((s) => (
        <section key={s} className="library-shelf">
          <h3>{t.shelves[s]}</h3>
          {found.filter((x) => x.shelf === s).map((x) => (
            <button key={x.id} type="button" className="library-card" onClick={() => onAdd(fromPreset(x, lang, config.mode))} onPointerDown={(e) => onDrag(e, x)}>
              <span className={`library-shot${shots[x.id]?.length > 1 ? " row" : ""}`}>
                {shots[x.id]?.map((url) => <img key={url} src={url} alt="" draggable={false} />)}
              </span>
              <span className="library-name">
                <Glyph name={x.icon ?? CARDS[x.type].icon} size={18} />
                <span>{x.name[n]}</span>
                <span className="library-add"><Glyph name="add" size={18} /></span>
              </span>
            </button>
          ))}
        </section>
      ))}
    </div>
  );
}

export type SideTab = "cards" | "add";

export function Sidebar({ tab, onTab, outline, library, t }: { tab: SideTab; onTab: (v: SideTab) => void; outline: ReactNode; library: ReactNode; t: Dict }) {
  const body = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (body.current) body.current.scrollTop = 0;
  }, [tab]);
  const adding = tab === "add";
  return (
    <div className="side">
      <div className="side-head">
        <Segmented value={tab} onChange={onTab} options={[["cards", t.sideCards], ["add", t.sideAdd]]} />
      </div>
      <div className="side-body" ref={body}>
        <AnimatePresence mode="wait" initial={false}>
          <motion.div key={adding ? "add" : "cards"} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.14 }}>
            {adding ? library : outline}
          </motion.div>
        </AnimatePresence>
      </div>
      {!adding && <div className="side-foot"><Button icon="add" onClick={() => onTab("add")}>{t.addCard}</Button></div>}
    </div>
  );
}

