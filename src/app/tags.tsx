import { createContext, useContext, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { createPortal } from "react-dom";
import { hasVars, splitText, type Lang, type TokenGroup, type Vars } from "../render";
import type { Dict } from "./i18n";
import { Glyph } from "./ui";

// Tags are {{names}} a text field can hold. The value is filled in whenever the README is rendered.
// Every text field of the editor is a TagInput: typing {{ or pressing the braces button, which puts {{ }} around the caret, lists the tags
// with their current values, and a field that holds tags shows the finished words underneath.
interface TagEnv {
  vars: Vars;
  groups: TokenGroup[];
  lang: Lang;
  t: Dict | null;
}

export const TagContext = createContext<TagEnv>({ vars: {}, groups: [], lang: "en", t: null });

// Picks the words of a pair for the language the app is in.
export function useWords() {
  const { lang } = useContext(TagContext);
  return (pair: [string, string]) => pair[lang === "ru" ? 1 : 0];
}

export function TagPreview({ value }: { value: string }) {
  const { vars, t } = useContext(TagContext);
  if (!hasVars(value)) return null;
  return (
    <span className="tag-preview">
      {splitText(value, vars).map((x, n) =>
        x.tag ? (
          <mark key={n} className={x.known ? "" : "unknown"} title={x.known ? `{{${x.tag}}}` : t?.tagUnknown}>
            {x.text || t?.tagEmpty}
          </mark>
        ) : (
          <span key={n}>{x.text}</span>
        ),
      )}
    </span>
  );
}

interface Menu {
  from: number; // where the {{ starts
  query: string;
  at: { left: number; top?: number; bottom?: number };
}

export interface TagInputProps {
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  multiline?: boolean;
  rows?: number;
  maxLength?: number;
  mono?: boolean;
  className?: string;
  label?: string;
}

export function TagInput({ value, onChange, placeholder, multiline, rows = 2, maxLength, mono, className = "", label }: TagInputProps) {
  const { groups, vars, t } = useContext(TagContext);
  const words = useWords();
  const el = useRef<HTMLInputElement & HTMLTextAreaElement>(null);
  const [menu, setMenu] = useState<Menu | null>(null);
  const [on, setOn] = useState(0);
  const caret = useRef<number | null>(null);
  const list = useRef<HTMLDivElement>(null);

  const place = (): Menu["at"] => {
    const r = el.current!.getBoundingClientRect();
    const left = Math.max(8, Math.min(r.left, innerWidth - 328));
    return innerHeight - r.bottom < 300 && r.top > 300 ? { left, bottom: innerHeight - r.top + 6 } : { left, top: r.bottom + 6 };
  };

  const found = useMemo(() => {
    if (!menu) return [];
    const q = menu.query.toLowerCase();
    return groups
      .map((g) => ({ ...g, tokens: g.tokens.filter((x) => !q || x.name.includes(q) || words(x.label).toLowerCase().includes(q)) }))
      .filter((g) => g.tokens.length);
  }, [menu, groups]);
  const flat = found.flatMap((g) => g.tokens);

  // The caret goes back to where the inserted tag ends once the new value is in the field.
  useLayoutEffect(() => {
    if (caret.current === null || !el.current) return;
    el.current.setSelectionRange(caret.current, caret.current);
    caret.current = null;
  }, [value]);
  useLayoutEffect(() => {
    list.current?.querySelector(".on")?.scrollIntoView({ block: "nearest" });
  }, [on]);

  const sense = (text: string, pos: number) => {
    const m = /\{\{\s*([A-Za-z0-9_]*)$/.exec(text.slice(0, pos));
    if (m) {
      setMenu({ from: m.index, query: m[1], at: place() });
      setOn(0);
    } else setMenu(null);
  };

  const insert = (name: string) => {
    const field = el.current;
    if (!field || !menu) return;
    const end = Math.max(menu.from, field.selectionEnd ?? value.length);
    const after = value.slice(end).replace(/^\s*\}\}/, "");
    const tag = `{{${name}}}`;
    caret.current = menu.from + tag.length;
    setMenu(null);
    field.focus();
    onChange(value.slice(0, menu.from) + tag + after);
  };

  // Changes the text and leaves the caret at a place in it.
  const write = (text: string, pos: number) => {
    caret.current = pos;
    onChange(text);
  };
  // Braces that were left empty go away again.
  const drop = () => {
    if (menu && value.startsWith("{{}}", menu.from)) write(value.slice(0, menu.from) + value.slice(menu.from + 4), menu.from);
    setMenu(null);
  };

  const onKeyDown = (e: KeyboardEvent) => {
    const pos = el.current?.selectionStart ?? 0;
    if (pos === el.current?.selectionEnd) {
      // Typing the closing braces steps over the ones already there; Backspace takes an empty pair as one.
      if (e.key === "}" && value[pos] === "}" && /\{\{[^{}]*\}?$/.test(value.slice(0, pos))) {
        e.preventDefault();
        el.current.setSelectionRange(pos + 1, pos + 1);
        return setMenu(null);
      }
      if (e.key === "Backspace" && value.slice(0, pos).endsWith("{{") && value.startsWith("}}", pos)) {
        e.preventDefault();
        write(value.slice(0, pos - 2) + value.slice(pos + 2), pos - 2);
        return setMenu(null);
      }
    }
    if (!menu) return;
    if (e.key === "Escape") {
      e.stopPropagation();
      e.nativeEvent.stopPropagation();
      drop();
    } else if (!flat.length) return;
    else if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      setOn((n) => (n + (e.key === "ArrowDown" ? 1 : flat.length - 1)) % flat.length);
    } else if (e.key === "Enter" || e.key === "Tab") {
      e.preventDefault();
      insert(flat[on].name);
    }
  };

  const toggle = () => {
    if (menu) return drop();
    const field = el.current!;
    const here = document.activeElement === field;
    const from = here ? (field.selectionStart ?? value.length) : value.length;
    const to = here ? (field.selectionEnd ?? from) : from;
    field.focus();
    // Inside a tag that is already there the menu is all that is missing.
    if (/\{\{\s*[A-Za-z0-9_]*$/.test(value.slice(0, from))) return sense(value, from);
    // A selected word becomes the name to look for; anything else stays, with the braces after it.
    const word = value.slice(from, to);
    const start = /^[A-Za-z0-9_]+$/.test(word) ? from : to;
    const name = start === from ? word : "";
    const text = `${value.slice(0, start)}{{${name}}}${value.slice(start + name.length)}`;
    write(text, start + 2 + name.length);
    sense(text, start + 2 + name.length);
  };

  const props = {
    ref: el,
    value,
    placeholder,
    className: `${className}${mono ? " mono" : ""}`.trim(),
    // A tag is longer than what it stands for, so a field that is short on purpose leaves room for one.
    maxLength: maxLength ? maxLength + 60 : undefined,
    spellCheck: mono ? false : undefined,
    "aria-label": label,
    onChange: (e: { target: { value: string; selectionStart: number | null } }) => {
      onChange(e.target.value);
      sense(e.target.value, e.target.selectionStart ?? e.target.value.length);
    },
    onKeyDown,
    onBlur: drop,
  };

  return (
    <span className={`tag-field${multiline ? " tall" : ""}`}>
      <span className="tag-box">
        {multiline ? <textarea {...props} rows={rows} /> : <input {...props} />}
        {groups.length > 0 && (
          <button type="button" className={`tag-btn${menu ? " on" : ""}`} title={t?.tagInsert} aria-label={t?.tagInsert} onPointerDown={(e) => e.preventDefault()} onClick={toggle}>
            <Glyph name="data_object" size={18} />
          </button>
        )}
      </span>
      <TagPreview value={value} />
      {menu && flat.length > 0 &&
        createPortal(
          <div ref={list} className="tag-menu" role="listbox" style={menu.at} onPointerDown={(e) => e.preventDefault()}>
            {found.map((g) => (
              <div key={g.id} className="tag-group">
                <span className="tag-group-name">{words(g.label)}</span>
                {g.tokens.map((x) => {
                  const n = flat.indexOf(x);
                  return (
                    <button key={x.name} type="button" role="option" aria-selected={n === on} className={`tag-option${n === on ? " on" : ""}`} onPointerEnter={() => setOn(n)} onClick={() => insert(x.name)}>
                      <span className="tag-option-text">
                        <span>{words(x.label)}</span>
                        <code>{`{{${x.name}}}`}</code>
                      </span>
                      <span className="tag-option-value">{vars[x.name] || t?.tagEmpty}</span>
                    </button>
                  );
                })}
              </div>
            ))}
          </div>,
          document.body,
        )}
    </span>
  );
}
