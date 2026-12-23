import { AnimatePresence, motion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import type { Lang } from "../render";
import type { Dict } from "./i18n";
import { addressOf, isPrivate, type Save } from "./saves";
import { Button, Glyph, IconButton, spring } from "./ui";

function ago(at: number, lang: Lang) {
  const f = new Intl.RelativeTimeFormat(lang, { numeric: "auto", style: "short" });
  const min = Math.round((at - Date.now()) / 60000);
  if (min > -60) return f.format(Math.min(0, min), "minute");
  if (min > -60 * 24) return f.format(Math.round(min / 60), "hour");
  return f.format(Math.round(min / 60 / 24), "day");
}

// The repositories and profiles edited in this browser, to go back and forth between them.
export function SavedMenu({ read, current, onOpen, onForget, onRefill, t, lang }: {
  read: () => Save[]; current: string; onOpen: (s: Save) => void; onForget: (s: Save) => boolean; onRefill?: () => void; t: Dict; lang: Lang;
}) {
  const [items, setItems] = useState<Save[] | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const open = items !== null;
  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => {
      if (!box.current?.contains(e.target as Node)) setItems(null);
    };
    const key = (e: KeyboardEvent) => e.key === "Escape" && setItems(null);
    addEventListener("pointerdown", away);
    addEventListener("keydown", key);
    return () => {
      removeEventListener("pointerdown", away);
      removeEventListener("keydown", key);
    };
  }, [open]);
  return (
    <div className="login-token-wrap" ref={box}>
      <button type="button" className={`login-token${open ? " on" : ""}`} aria-expanded={open} title={t.saves} aria-label={t.saves} onClick={() => setItems(open ? null : read())}>
        <Glyph name="history" size={20} />
      </button>
      <AnimatePresence>
        {items && (
          <motion.div className="token-pop saved-pop" initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={spring}>
            <span className="field-label">{t.saves}</span>
            {items.length > 0 && (
              <div className="saved-list">
                {items.map((s) => (
                  <div key={s.key} className={`saved-row${s.key === current ? " on" : ""}`}>
                    <button type="button" className="saved-open" aria-current={s.key === current} onClick={() => { setItems(null); if (s.key !== current) onOpen(s); }}>
                      <Glyph name={s.config.mode !== "repo" ? "person" : isPrivate(s.key) ? "lock" : "folder"} size={20} />
                      <span className="saved-name">
                        <span>{addressOf(s.config)}</span>
                        <span>{s.copy ? t.savesCopy : ago(s.at, lang)}</span>
                      </span>
                    </button>
                    {s.key !== current && <IconButton icon="delete" title={t.savesForget} onClick={() => onForget(s) && setItems(read())} />}
                  </div>
                ))}
              </div>
            )}
            <p className="note">{items.length ? t.savesNote : t.savesEmpty}</p>
            {onRefill && <Button kind="tonal" icon="restart_alt" onClick={() => { setItems(null); onRefill(); }}>{t.refill}</Button>}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
