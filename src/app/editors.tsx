import { AnimatePresence, motion, Reorder, useDragControls } from "motion/react";
import { useState, type ReactNode } from "react";
import { shape } from "../render/kit";
import { readmeText, resolveConfig, varsOf } from "../render";
import type { Align, Config, Data, Divider, DividerLook, DividerShape, GalleryData, Mode, SchemeName, Shot, TilesData, TreeData } from "../render";
import { DECOR_PRESETS, decorPreset, MOVING, TILE_META, type Tile, type TileKind, type Todos } from "../render";
import { CardInspector } from "./forms";
import type { Dict } from "./i18n";
import { activePreset, applyPreset, presetsFor } from "./presets";
import { TagInput, useWords } from "./tags";
import { bouncy, Button, Field, Glyph, IconButton, IconSelect, ItemList, Section, Segmented, ShapePicker, spring, Switch, useKeys } from "./ui";

export type SheetId = "style" | "text" | `card:${string}`;

interface Props {
  c: Config;
  set: (fn: (c: Config) => Config) => void;
  t: Dict;
  d: Data;
}

// An uploaded picture is cropped to a square and shrunk, so it stays small inside the saved setup.
async function toAvatar(file: File): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const side = Math.min(img.naturalWidth, img.naturalHeight) || 256;
    const size = Math.min(256, side);
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = size;
    canvas.getContext("2d")!.drawImage(img, (img.naturalWidth - side) / 2, (img.naturalHeight - side) / 2, side, side, 0, 0, size, size);
    return canvas.toDataURL(file.type === "image/jpeg" ? "image/jpeg" : "image/png", 0.86);
  } finally {
    URL.revokeObjectURL(url);
  }
}

// The picture, its mask and the shape behind it are chosen one by one.
function AvatarSection({ h, up, t }: { h: Config["hero"]; up: (v: Partial<Config["hero"]>) => void; t: Dict }) {
  const source = h.avatarSource ?? "github";
  const motion = h.avatarMotion ?? "halo";
  return (
    <>
      <Section title={t.avatarSource}>
        <Segmented value={source} onChange={(avatarSource) => up({ avatarSource })} options={[["github", t.srcGithub], ["icon", t.srcIcon], ["upload", t.srcUpload]]} />
        {source === "icon" && (
          <div className="inline">
            <span className="field-label">{t.pictureIcon}</span>
            <IconSelect value={h.avatarIcon || "person"} onChange={(avatarIcon) => up({ avatarIcon })} t={t} />
          </div>
        )}
        {source === "upload" && (
          <>
            <label className="from-avatar file">
              <Glyph name="add_photo_alternate" size={22} />
              {h.avatarImage ? t.replacePicture : t.uploadPicture}
              <input type="file" accept="image/*" onChange={(e) => { const f = e.target.files?.[0]; if (f) toAvatar(f).then((avatarImage) => up({ avatarImage })).catch(() => {}); e.target.value = ""; }} />
            </label>
            {h.avatarImage && <Button kind="text" icon="delete" onClick={() => up({ avatarImage: undefined })}>{t.removePicture}</Button>}
          </>
        )}
      </Section>
      <Section title={t.avatarShape}>
        <ShapePicker value={h.avatarShape} onChange={(s) => up({ avatarShape: s ?? "cookie12" })} />
      </Section>
      <Section title={t.avatarMotion}>
        <Chips value={motion} onChange={(avatarMotion) => up({ avatarMotion })} options={[["halo", t.motionHalo], ["spin", t.motionSpin], ["both", t.motionBoth], ["same", t.motionSame], ["none", t.motionNone]]} />
      </Section>
      {(motion === "halo" || motion === "both" || motion === "same") && (
        <Section title={t.haloShape}>
          <ShapePicker value={h.haloShape} onChange={(haloShape) => up({ haloShape })} allowAuto autoLabel={t.sameAsPicture} />
        </Section>
      )}
    </>
  );
}

// The shapes behind the header, picked as a whole.
const TONE_CLASS = { primaryContainer: "tone-a", secondaryContainer: "tone-b", tertiaryContainer: "tone-c", primary: "tone-d" } as const;

function DecorPicker({ h, up, t }: { h: Config["hero"]; up: (v: Partial<Config["hero"]>) => void; t: Dict }) {
  const words = useWords();
  const on = decorPreset(h.decor);
  const options = [...DECOR_PRESETS.map((x) => ({ id: x.id, name: words(x.name), items: x.items })), ...(on === null ? [{ id: "own", name: t.decorOwn, items: h.decor! }] : [])];
  return (
    <Section title={t.decor}>
      <div className="decors" role="radiogroup" aria-label={t.decor}>
        {options.map((x) => {
          const picked = x.id === (on ?? "own");
          return (
            <button key={x.id} type="button" role="radio" aria-checked={picked} className={`decor-opt${picked ? " on" : ""}`} onClick={() => up({ decor: x.items })}>
              <svg viewBox="0 0 840 300" aria-hidden="true">
                <circle className="decor-face" cx="150" cy="150" r="86" />
                <rect className="decor-words" x="290" y="104" width="250" height="40" rx="20" />
                <rect className="decor-words" x="290" y="170" width="160" height="24" rx="12" />
                {x.items.map((d, n) => <path key={n} className={TONE_CLASS[d.tone ?? "primaryContainer"]} opacity={d.opacity} d={shape(d.shape, d.x, d.y, d.size)} />)}
              </svg>
              <span>{x.name}</span>
            </button>
          );
        })}
      </div>
    </Section>
  );
}

// Hero, shared by the profile block and the repository header card.
export function HeroBody({ h, c, up, t }: { h: Config["hero"]; c: Config; up: (v: Partial<Config["hero"]>) => void; t: Dict }) {
  return (
    <>
      <Section title={t.secText}>
        <Field label={t.greeting} value={h.greeting} onChange={(greeting) => up({ greeting })} maxLength={40} />
        <Field label={t.name} value={h.name} placeholder={(c.mode === "repo" ? c.repoName : c.login) || t.namePlaceholder} onChange={(name) => up({ name })} maxLength={32} />
        <Field label={t.subtitle} value={h.subtitle} onChange={(subtitle) => up({ subtitle })} multiline maxLength={140} />
        <Switch label={t.typing} value={h.typing} onChange={(typing) => up({ typing })} />
      </Section>
      <AvatarSection h={h} up={up} t={t} />
      <Section title={t.chips}>
        <ItemList items={h.chips} onChange={(chips) => up({ chips })} t={t} max={4} fresh={{ icon: "star", label: "New" }} />
      </Section>
      <DecorPicker h={h} up={up} t={t} />
      <Section title={t.link}>
        <Field label={t.lookLink} value={h.url ?? ""} placeholder={c.mode === "repo" ? "{{homepage}}" : "https://"} onChange={(url) => up({ url: url || undefined })} />
      </Section>
    </>
  );
}

// Stat tiles: each one picks what it shows, a label and an icon. Tiles can be added, removed and reordered.
const PROFILE_KINDS: TileKind[] = ["stars", "contributions", "repos", "followers", "streak", "longest", "custom"];
const REPO_KINDS: TileKind[] = ["stars", "forks", "issues", "release", "watchers", "license", "language", "size", "updated", "custom"];

// A label that was never edited follows the kind, in whichever language it was written.
function relabel(old: Tile, kind: TileKind): string {
  const was = TILE_META[old.kind].label;
  const i = was.indexOf(old.label);
  return old.label === "" || i >= 0 ? TILE_META[kind].label[i < 0 ? 0 : i] : old.label;
}

function Chips<T extends string>({ value, options, onChange }: { value: T; options: [T, string][]; onChange: (v: T) => void }) {
  return (
    <div className="chips-wrap">
      {options.map(([v, label]) => (
        <motion.button key={v} type="button" layout className={`filter-chip${v === value ? " on" : ""}`} onClick={() => onChange(v)} whileTap={{ scale: 0.92 }} transition={bouncy}>
          {label}
        </motion.button>
      ))}
    </div>
  );
}

// A card in a reorderable list: a row with the grip, icon, name and buttons, and anything else below it.
function ListCard({ id, icon, name, onName, placeholder, maxLength, extra, onRemove, children, t }: {
  id: string; icon: ReactNode; name: string; onName: (v: string) => void; placeholder: string; maxLength: number;
  extra?: ReactNode; onRemove: () => void; children?: ReactNode; t: Dict;
}) {
  const controls = useDragControls();
  return (
    <Reorder.Item value={id} as="div" className="group-card" dragListener={false} dragControls={controls} initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.9 }} transition={spring} whileDrag={{ scale: 1.03, zIndex: 5 }}>
      <div className="row bare">
        <span className="grip" onPointerDown={(e) => controls.start(e)} title={t.move}>
          <Glyph name="drag_indicator" size={20} />
        </span>
        {icon}
        <TagInput className="row-input" value={name} placeholder={placeholder} label={placeholder} maxLength={maxLength} onChange={onName} />
        {extra}
        <IconButton icon="close" title={t.remove} onClick={onRemove} />
      </div>
      {children}
    </Reorder.Item>
  );
}

function TileRow({ id, tile, kinds, onChange, onRemove, t }: { id: string; tile: Tile; kinds: TileKind[]; onChange: (v: Tile) => void; onRemove: () => void; t: Dict }) {
  const [open, setOpen] = useState(false);
  const pick = (kind: TileKind) => onChange({ ...tile, kind, label: relabel(tile, kind), icon: tile.icon && tile.icon !== TILE_META[tile.kind].icon ? tile.icon : undefined });
  return (
    <ListCard id={id} t={t} name={tile.label} placeholder={t.label} maxLength={28} onName={(label) => onChange({ ...tile, label })} onRemove={onRemove}
      icon={<IconSelect value={tile.icon || TILE_META[tile.kind].icon} onChange={(icon) => onChange({ ...tile, icon })} t={t} />}
      extra={
        <motion.span animate={{ rotate: open ? 180 : 0 }} transition={bouncy}>
          <IconButton icon="keyboard_arrow_down" title={t.kind} active={open} onClick={() => setOpen(!open)} />
        </motion.span>
      }
    >
      <AnimatePresence initial={false}>
        {open && (
          <motion.div className="card-body" initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={spring}>
            <span className="field-label">{t.kind}</span>
            <Chips value={tile.kind} onChange={pick} options={kinds.map((k) => [k, t.tileKinds[k]])} />
          </motion.div>
        )}
      </AnimatePresence>
      {tile.kind === "custom" && <Field label={t.value} value={tile.value ?? ""} placeholder={t.valuePlaceholder} maxLength={20} onChange={(value) => onChange({ ...tile, value })} />}
      {open && (
        <div className="tile-more">
          <Field label={t.unit} value={tile.unit ?? ""} onChange={(unit) => onChange({ ...tile, unit: unit || undefined })} />
          <Field label={t.link} value={tile.url ?? ""} placeholder={t.auto} onChange={(url) => onChange({ ...tile, url: url || undefined })} />
        </div>
      )}
    </ListCard>
  );
}

function Tiles({ tiles, onChange, t, kinds, max = 8 }: { tiles: Tile[]; onChange: (v: Tile[]) => void; t: Dict; kinds: TileKind[]; max?: number }) {
  const keys = useKeys(tiles.length);
  const byKey = new Map(keys.current.map((k, i) => [k, tiles[i]]));
  const reorder = (next: string[]) => {
    keys.current = next;
    onChange(next.map((k) => byKey.get(k)!));
  };
  return (
    <Section title={t.tiles}>
      <div className="item-list">
        <Reorder.Group axis="y" values={keys.current} onReorder={reorder} as="div" className="rows">
          <AnimatePresence initial={false}>
            {keys.current.map((k, i) => (
              <TileRow key={k} id={k} tile={tiles[i]} kinds={kinds} t={t}
                onChange={(v) => onChange(tiles.map((x, j) => (j === i ? v : x)))}
                onRemove={() => { keys.current = keys.current.filter((x) => x !== k); onChange(tiles.filter((_, j) => j !== i)); }}
              />
            ))}
          </AnimatePresence>
        </Reorder.Group>
        {tiles.length < max && (
          <Button kind="tonal" icon="add" onClick={() => onChange([...tiles, { kind: kinds[0], label: TILE_META[kinds[0]].label[0] }])}>
            {t.addTile}
          </Button>
        )}
      </div>
    </Section>
  );
}

// Divider
const DIVIDER_SHAPES: DividerShape[] = ["wave", "line", "fade", "dashed", "dotted", "zigzag", "shapes"];
const ALIGNS: Align[] = ["left", "center", "right"];

// Screenshots. Pictures are shrunk and kept inside the setup, since a README image cannot load other files.
const readData = (file: Blob) =>
  new Promise<string>((done, fail) => {
    const r = new FileReader();
    r.onload = () => done(String(r.result));
    r.onerror = () => fail(r.error);
    r.readAsDataURL(file);
  });

function shrink(source: CanvasImageSource, width: number, height: number) {
  const scale = Math.min(1, 960 / width);
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(height * scale);
  const g = canvas.getContext("2d")!;
  g.fillStyle = "#fff";
  g.fillRect(0, 0, canvas.width, canvas.height);
  g.drawImage(source, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL("image/jpeg", 0.8);
}

async function toShot(file: File): Promise<Shot> {
  const name = file.name.replace(/\.[^.]+$/, "").replace(/[-_]+/g, " ").slice(0, 40);
  // A small GIF is kept as it is, so it keeps moving.
  if (file.type === "image/gif" && file.size <= 1_500_000) return { image: await readData(file), caption: name };
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    return { image: shrink(img, img.naturalWidth || 960, img.naturalHeight || 600), caption: name };
  } finally {
    URL.revokeObjectURL(url);
  }
}

// Style
export const SEEDS = ["#FF5CA8", "#B36CFF", "#5C7CFF", "#2BB3C0", "#3DAA6B", "#C9A800", "#FF8A3D", "#E5484D"];

function Style({ c, set, t, avatarSeed, onReset, onImage }: Props & { avatarSeed: string | null; onReset: () => void; onImage: (f: File) => void }) {
  const preset = activePreset(c);
  const presets = presetsFor(c);
  const names: Record<string, string> = c.mode === "repo" ? t.repoPresets : t.presets;
  return (
    <>
      <Section title={t.templates}>
        <div className="presets">
          {Object.keys(presets).map((id) => (
            <motion.button key={id} type="button" className={`preset${preset === id ? " on" : ""}`} onClick={() => set((c) => applyPreset(c, id))} whileTap={{ scale: 0.94 }} transition={bouncy}>
              <span className="preset-bars">
                {presets[id].slice(0, 5).map((b) => (
                  <span key={b} className={`bar bar-${b}`} />
                ))}
              </span>
              <span>{names[id]}</span>
            </motion.button>
          ))}
        </div>
      </Section>
      <Section title={t.seed}>
        <div className="swatches">
          {SEEDS.map((s) => (
            <motion.button key={s} type="button" className={`swatch${c.seed.toUpperCase() === s ? " on" : ""}`} style={{ background: s }} onClick={() => set((c) => ({ ...c, seed: s, seedFromAvatar: false }))} whileTap={{ scale: 0.85 }} whileHover={{ scale: 1.1 }} transition={bouncy} aria-label={s}>
              {c.seed.toUpperCase() === s && <Glyph name="check" size={20} />}
            </motion.button>
          ))}
          <label className={`swatch custom${!SEEDS.includes(c.seed.toUpperCase()) ? " on" : ""}`} title={t.custom} style={{ background: c.seed }}>
            <Glyph name="palette" size={20} />
            <input type="color" value={c.seed} onChange={(e) => set((c) => ({ ...c, seed: e.target.value.toUpperCase(), seedFromAvatar: false }))} />
          </label>
        </div>
        <label className="from-avatar file">
          <Glyph name="add_photo_alternate" size={22} />
          {t.fromImage}
          <input type="file" accept="image/*" onChange={(e) => { const f = e.target.files?.[0]; if (f) onImage(f); e.target.value = ""; }} />
        </label>
        {avatarSeed && (
          <button type="button" className={`from-avatar${c.seedFromAvatar ? " on" : ""}`} onClick={() => set((c) => ({ ...c, seed: avatarSeed, seedFromAvatar: true }))}>
            <span className="dot" style={{ background: avatarSeed }} />
            {t.fromAvatar}
          </button>
        )}
      </Section>
      <Section title={t.scheme}>
        <div className="chips-wrap">
          {(Object.keys(t.schemes) as SchemeName[]).map((s) => (
            <motion.button key={s} type="button" layout className={`filter-chip${c.scheme === s ? " on" : ""}`} onClick={() => set((c) => ({ ...c, scheme: s }))} whileTap={{ scale: 0.92 }} transition={bouncy}>
              {c.scheme === s && <Glyph name="check" size={18} />}
              {t.schemes[s]}
            </motion.button>
          ))}
        </div>
      </Section>
      <Section title={t.secOptions}>
        <Switch label={t.iconFill} value={c.iconFill !== false} onChange={(iconFill) => set((c) => ({ ...c, iconFill }))} />
        <Switch label={t.motion} value={c.motion} onChange={(motion) => set((c) => ({ ...c, motion }))} />
      </Section>
      <Button kind="text" icon="restart_alt" onClick={onReset}>{t.reset}</Button>
    </>
  );
}

// Editors of the card types that need more than a form (forms.tsx). Each one works on a single section, through `up`.

type UpData = (v: Record<string, unknown>) => void;

export function TilesCard({ data, mode, up, t }: { data: TilesData; mode?: Mode; up: UpData; t: Dict }) {
  const repo = mode === "repo";
  return (
    <>
      <Tiles tiles={data.tiles} onChange={(tiles) => up({ tiles })} t={t} kinds={repo ? REPO_KINDS : PROFILE_KINDS} max={8} />
      {repo && (
        <Section title={t.secOptions}>
          <Field label={t.statNoRelease} value={data.noRelease} onChange={(noRelease) => up({ noRelease })} maxLength={24} />
          <Switch label={t.showBuild} value={data.showBuild} onChange={(showBuild) => up({ showBuild })} />
          <Switch label={t.showDate} value={data.showDate} onChange={(showDate) => up({ showDate })} />
          <Switch label={t.showTopics} value={data.showTopics} onChange={(showTopics) => up({ showTopics })} />
        </Section>
      )}
      {repo && data.showBuild && (
        <Section title={t.statLabels}>
          <Field label={t.statPassing} value={data.passing} onChange={(passing) => up({ passing })} maxLength={30} />
          <Field label={t.statFailing} value={data.failing} onChange={(failing) => up({ failing })} maxLength={30} />
          <Field label={t.statRunning} value={data.running} onChange={(running) => up({ running })} maxLength={30} />
        </Section>
      )}
    </>
  );
}

const CAPTION_PLACES = ["under", "center", "over", "top"] as const;
const SHOT_EXT = /\.(png|jpe?g|gif|webp|avif)$/i;

export function GalleryCardEditor({ data, up, shots, t }: { data: GalleryData; up: UpData; shots: Record<string, string>; t: Dict }) {
  const items: Shot[] = data.items ?? [];
  const place = data.captionAt ?? "over";
  const [path, setPath] = useState("");
  const [bad, setBad] = useState("");
  const keys = useKeys(items.length);
  const byKey = new Map(keys.current.map((k, i) => [k, items[i]]));
  const reorder = (next: string[]) => {
    keys.current = next;
    up({ items: next.map((k) => byKey.get(k)!) });
  };
  const change = (i: number, v: Shot) => up({ items: items.map((x, j) => (j === i ? v : x)) });
  const addFiles = async (files: File[]) => {
    const added: Shot[] = [];
    for (const file of files) {
      const shot = await toShot(file).catch(() => null);
      if (shot) added.push(shot);
    }
    if (added.length) up({ items: [...items, ...added].slice(0, 12) });
  };
  const addPath = () => {
    const p = path.trim().replace(/^\.\//, "");
    if (!p || p.startsWith("/") || p.includes("..") || !SHOT_EXT.test(p)) return setBad(t.shotPathBad);
    setBad("");
    setPath("");
    const caption = p.split("/").pop()!.replace(/\.[^.]+$/, "").replace(/[-_]+/g, " ").slice(0, 40);
    up({ items: [...items, { path: p, caption }].slice(0, 12) });
  };
  return (
    <>
      <Section title={t.secText}>
        <Field label={t.cardCaption} value={data.caption} onChange={(caption) => up({ caption })} maxLength={120} />
        <Segmented value={data.fit ?? "cover"} onChange={(fit) => up({ fit })} options={[["cover", t.fitCover], ["contain", t.fitContain]]} />
        {MOVING.includes(data.layout) && <p className="note">{items.length < 2 ? t.movingNote : t.arrowsNote}</p>}
      </Section>
      <Section title={t.captions}>
        <Switch label={t.captionsShow} value={!data.captionOff} onChange={(v) => up({ captionOff: v ? undefined : true })} />
        {!data.captionOff && (
          <div className="caption-places" role="radiogroup" aria-label={t.captions}>
            {CAPTION_PLACES.map((at) => (
              <button key={at} type="button" role="radio" aria-checked={place === at} className={`layout-opt${place === at ? " on" : ""}`} onClick={() => up({ captionAt: at })}>
                <span className={`caption-place ${at}`}><i /><b /></span>
                <span>{t.captionPlaces[at]}</span>
              </button>
            ))}
          </div>
        )}
      </Section>
      <Section title={t.pictures}>
        <div className="item-list">
          <Reorder.Group axis="y" values={keys.current} onReorder={reorder} as="div" className="rows">
            <AnimatePresence initial={false}>
              {keys.current.map((k, i) => {
                const shot = items[i];
                const thumb = shot.image || shots[shot.path ?? ""];
                return (
                  <ListCard key={k} id={k} t={t} name={shot.caption} placeholder={t.caption} maxLength={40} onName={(caption) => change(i, { ...shot, caption })}
                    onRemove={() => { keys.current = keys.current.filter((x) => x !== k); up({ items: items.filter((_, j) => j !== i) }); }}
                    icon={thumb ? <img className="shot-thumb" src={thumb} alt="" draggable={false} /> : <span className="shot-thumb missing"><Glyph name="image" size={22} /></span>}
                  >
                    {shot.path && <p className="note row-note">{shot.path}</p>}
                    <div className="shot-link"><Field label={t.link} value={shot.url ?? ""} placeholder="https://" onChange={(url) => change(i, { ...shot, url: url || undefined })} /></div>
                  </ListCard>
                );
              })}
            </AnimatePresence>
          </Reorder.Group>
          {items.length < 12 && (
            <>
              <label className="from-avatar file">
                <Glyph name="add_photo_alternate" size={22} />
                {t.addShot}
                <input type="file" accept="image/*" multiple onChange={(e) => { addFiles([...(e.target.files ?? [])]); e.target.value = ""; }} />
              </label>
              <div className="inline">
                <input
                  className="row-input"
                  value={path}
                  placeholder={t.shotPathPlaceholder}
                  spellCheck={false}
                  autoCapitalize="off"
                  aria-label={t.shotPath}
                  onChange={(e) => { setPath(e.target.value); setBad(""); }}
                  onKeyDown={(e) => e.key === "Enter" && addPath()}
                />
                <Button kind="tonal" icon="add" onClick={addPath} disabled={!path.trim()}>{t.shotPathAdd}</Button>
              </div>
              {bad && <p className="note bad">{bad}</p>}
              <p className="note">{t.shotPath}</p>
            </>
          )}
        </div>
      </Section>
    </>
  );
}

export function TreeCardEditor({ data, up, t, busy, onFetch }: { data: TreeData; up: UpData; t: Dict; busy: boolean; onFetch: () => void }) {
  const source = data.source ?? "manual";
  return (
    <>
      <Section title={t.treeSource}>
        <Segmented value={source} onChange={(s) => up({ source: s })} options={[["auto", t.treeAuto], ["manual", t.treeManual]]} />
        <p className="note">{source === "auto" ? t.treeAutoNote : t.treeManualNote}</p>
        <Button kind="tonal" icon="account_tree" onClick={onFetch} disabled={busy}>{busy ? t.treeFetching : t.fetchTree}</Button>
      </Section>
      <Section title={t.tree}>
        <label className="field tree-field">
          <textarea value={data.tree} rows={Math.min(16, Math.max(8, data.tree.split("\n").length + 1))} placeholder={t.treePlaceholder} spellCheck={false} maxLength={2000} onChange={(e) => up({ tree: e.target.value, source: "manual" })} />
        </label>
        <p className="note">{t.treeNote}</p>
      </Section>
    </>
  );
}

export function SocialsCardEditor({ data, up, t }: { data: Config["socials"]; up: UpData; t: Dict }) {
  const items = data.items.map((s) => ({ icon: s.icon, label: s.url }));
  return (
    <>
      <Section title={t.socialView}>
        <Segmented value={data.variant} onChange={(variant) => up({ variant })} options={[["icon", t.socialIcons], ["chip", t.socialChips]]} />
        <Switch label={t.cardBg} value={!!data.card} onChange={(card) => up({ card })} />
        <div className="chips-wrap">
          {(Object.keys(t.socialFills) as Config["socials"]["fill"][]).map((f) => (
            <motion.button key={f} type="button" layout className={`filter-chip${data.fill === f ? " on" : ""}`} onClick={() => up({ fill: f })} whileTap={{ scale: 0.92 }} transition={bouncy}>
              {data.fill === f && <Glyph name="check" size={18} />}
              {t.socialFills[f]}
            </motion.button>
          ))}
        </div>
      </Section>
      <Section title={t.shape}>
        {data.variant === "icon" ? (
          <ShapePicker value={data.shape} onChange={(shape) => up({ shape })} allowAuto autoLabel={t.mix} />
        ) : (
          <Segmented value={data.shape === "soft" ? "soft" : "pill"} onChange={(v) => up({ shape: v === "soft" ? "soft" : undefined })} options={[["pill", t.rounded], ["soft", t.squarish]]} />
        )}
      </Section>
      <Section title={t.socialUrl}>
        <ItemList
          items={items}
          onChange={(v) => up({ items: v.map((i) => ({ icon: i.icon, url: i.label })) })}
          t={t}
          max={8}
          prefer="brands"
          fresh={{ icon: "brand:github", label: "https://" }}
        />
      </Section>
    </>
  );
}

export function ButtonsCardEditor({ data, up, t }: { data: Config["buttons"]; up: UpData; t: Dict }) {
  const items = data.items;
  const upItems = (next: typeof items) => up({ items: next });
  return (
    <>
      <AnimatePresence initial={false}>
        {items.map((b, i) => {
          const setB = (v: Partial<typeof b>) => upItems(items.map((x, j) => (j === i ? { ...x, ...v } : x)));
          return (
            <motion.div key={i} className="group-card" layout initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, scale: 0.95 }} transition={spring}>
              <div className="group-head">
                <IconSelect value={b.icon} onChange={(icon) => setB({ icon })} t={t} />
                <Field value={b.label} placeholder={t.label} onChange={(label) => setB({ label })} maxLength={28} />
                <IconButton icon="delete" title={t.remove} onClick={() => upItems(items.filter((_, j) => j !== i))} />
              </div>
              <Field label={t.link} value={b.url} placeholder={t.linkPlaceholder} onChange={(url) => setB({ url })} />
              <Segmented value={b.style} onChange={(style) => setB({ style })} options={[["filled", t.filled], ["tonal", t.tonal]]} />
            </motion.div>
          );
        })}
      </AnimatePresence>
      {items.length < 6 && (
        <Button kind="outlined" icon="add" onClick={() => upItems([...items, { icon: "link", label: "Link", url: "https://", style: "tonal" }])}>
          {t.add}
        </Button>
      )}
      <Section title={t.secOptions}>
        <Switch label={t.cardBg} value={!!data.card} onChange={(card) => up({ card })} />
      </Section>
    </>
  );
}

const DIVIDER_LOOKS: DividerLook[] = ["pill", "solid", "outline", "plain", "badge", "large"];

export function DividerCardEditor({ data, up, t }: { data: Divider; up: UpData; t: Dict }) {
  return (
    <>
      <Section title={t.dividerShape}>
        <div className="chips-wrap">
          {DIVIDER_SHAPES.map((s) => (
            <motion.button key={s} type="button" layout className={`filter-chip${data.shape === s ? " on" : ""}`} onClick={() => up({ shape: s })} whileTap={{ scale: 0.92 }} transition={bouncy}>
              {data.shape === s && <Glyph name="check" size={18} />}
              {t.dividerShapes[s]}
            </motion.button>
          ))}
        </div>
      </Section>
      <Section title={t.align}>
        <Segmented value={data.align} onChange={(align) => up({ align })} options={ALIGNS.map((a) => [a, t.aligns[a]] as [Align, string])} />
      </Section>
      <Section title={t.secLabel}>
        <Field label={t.dividerText} value={data.text} placeholder={t.dividerTextPlaceholder} onChange={(text) => up({ text })} maxLength={30} />
        <div className="inline">
          <span className="field-label">{t.dividerIcon}</span>
          <IconSelect value={data.icon || undefined} onChange={(icon) => up({ icon })} t={t} empty="–" />
          {data.icon && <Button kind="text" onClick={() => up({ icon: "" })}>{t.remove}</Button>}
        </div>
        {(data.text.trim() || data.icon) && (
          <div className="label-looks" role="radiogroup" aria-label={t.dividerLook}>
            {DIVIDER_LOOKS.map((look) => (
              <button key={look} type="button" role="radio" aria-checked={(data.look ?? "pill") === look} className={`layout-opt${(data.look ?? "pill") === look ? " on" : ""}`} onClick={() => up({ look })}>
                <span className={`label-look ${look}`}><i /><b /><i /></span>
                <span>{t.dividerLooks[look]}</span>
              </button>
            ))}
          </div>
        )}
      </Section>
    </>
  );
}

// The text README at the foot of the README: built from the cards until it is edited here.
function TextReadmeSheet({ c, set, d, t }: Props) {
  const auto = readmeText(resolveConfig(c, varsOf(c, d)), d);
  const custom = c.textReadme !== undefined;
  return (
    <Section title={t.textReadme}>
      <Field label={t.textReadme} value={custom ? c.textReadme! : auto} multiline rows={20} mono onChange={(text) => set((k) => ({ ...k, textReadme: text }))} />
      <p className="note">{t.textReadmeNote}</p>
      {custom && <Button kind="tonal" icon="restart_alt" onClick={() => set((k) => ({ ...k, textReadme: undefined }))}>{t.textReadmeReset}</Button>}
    </Section>
  );
}

export function SheetBody({ id, shots, onFetchTree, treeBusy, todos, todoBusy, onReadTodos, onRemove, ...p }: Props & { todos: Todos; todoBusy: boolean; onReadTodos: () => void; id: SheetId; avatarSeed: string | null; onReset: () => void; onImage: (f: File) => void; onRemove: () => void; shots: Record<string, string>; onFetchTree: (sectionId: string) => void; treeBusy: boolean }) {
  if (id === "text") return <TextReadmeSheet {...p} />;
  if (id.startsWith("card:")) {
    const card = (p.c.cards ?? []).find((k) => `card:${k.id}` === id);
    return card ? <CardInspector c={p.c} card={card} set={p.set} t={p.t} d={p.d} shots={shots} onFetchTree={onFetchTree} treeBusy={treeBusy} todos={todos} todoBusy={todoBusy} onReadTodos={onReadTodos} onRemove={onRemove} /> : null;
  }
  return <Style {...p} />;
}
