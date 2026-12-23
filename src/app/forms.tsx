import { AnimatePresence, motion, Reorder, useDragControls } from "motion/react";
import { useContext, useState, type ReactNode } from "react";
import { CARDS, defaultTitle, fitsMode, newCardId, SECTION_TYPES, type BadgeTone, type CardLook, type CardPart, type CardType, type Config, type Data, type GalleryData, type ProjectsData, type RepoCard, type TilesData, type TreeData, type Todos, type ListData, todoSources } from "../render";
import { ButtonsCardEditor, DividerCardEditor, GalleryCardEditor, HeroBody, SocialsCardEditor, TilesCard, TreeCardEditor } from "./editors";
import type { Dict } from "./i18n";
import { duplicate, starter } from "./library";
import { ProjectsEditor } from "./projects";
import { TagContext, TagInput, useWords } from "./tags";
import { bouncy, Button, Field, Glyph, IconButton, IconSelect, Section, Segmented, ShapePicker, spring, Switch, useKeys } from "./ui";

// Card editors are described, not written: each type lists its fields and one renderer draws them.
type Pair = [string, string];
type Values = Record<string, any>;

type FormField = { when?: (root: Values) => boolean } & (
  | { kind: "text"; key: string; label: Pair; hint?: string; rows?: number; mono?: boolean }
  | { kind: "lines"; key: string; label: Pair; hint?: string }
  | { kind: "choice"; key: string; label: Pair; options: [string | number, Pair][]; fallback: string | number }
  | { kind: "switch"; key: string; label: Pair; fallback?: boolean }
  | { kind: "note"; text: Pair }
  | { kind: "list"; key: string; label: Pair; add: Pair; fresh: () => Values; main: string; hint: Pair; icon?: string; beside?: { key: string; hint: Pair }; fields: FormField[]; open?: boolean });

const L = {
  icon: ["Icon", "Иконка"], label: ["Label", "Подпись"], text: ["Text", "Текст"], link: ["Link", "Ссылка"], caption: ["Caption", "Подпись"],
} satisfies Record<string, Pair>;

const TONES: [BadgeTone, Pair][] = [["primary", ["Main", "Основной"]], ["secondary", ["Second", "Второй"]], ["tertiary", ["Third", "Третий"]], ["neutral", ["Neutral", "Нейтральный"]]];
const BUTTON_STYLES: [string, Pair][] = [["filled", ["Filled", "Заливка"]], ["tonal", ["Tonal", "Тональная"]], ["outlined", ["Outline", "Контур"]]];
const COLUMNS: [number, Pair][] = [[0, ["Auto", "Авто"]], [1, ["1", "1"]], [2, ["2", "2"]], [3, ["3", "3"]], [4, ["4", "4"]]];

const FORMS: Partial<Record<CardType, FormField[]>> = {
  list: [
    {
      kind: "list", key: "groups", label: ["Items", "Пункты"], add: ["Add group", "Добавить группу"], fresh: () => ({ title: "", items: [] }), main: "title", hint: ["Group name (optional)", "Название группы (необязательно)"], open: true,
      fields: [
        {
          kind: "list", key: "items", label: ["", ""], add: ["Add item", "Добавить пункт"], fresh: () => ({ icon: "star", label: "" }), main: "label", hint: L.label, icon: "icon",
          fields: [
            { kind: "text", key: "text", label: ["Second line", "Вторая строка"], rows: 2 },
            { kind: "text", key: "url", label: L.link, hint: "https://" },
            { kind: "switch", key: "done", label: ["Done", "Готово"], when: (root) => root.layout === "checks" },
          ],
        },
      ],
    },
  ],
  badges: [
    { kind: "choice", key: "align", label: ["Placement", "Расположение"], options: [["left", ["Left", "Слева"]], ["center", ["Center", "По центру"]]], fallback: "left" },
    {
      kind: "list", key: "items", label: ["Badges", "Бейджи"], add: ["Add badge", "Добавить бейдж"], fresh: () => ({ icon: "star", label: "", value: "" }), main: "label", hint: L.label, icon: "icon", beside: { key: "value", hint: ["Value", "Значение"] },
      fields: [{ kind: "choice", key: "tone", label: ["Color", "Цвет"], options: TONES, fallback: "primary" }, { kind: "text", key: "url", label: L.link, hint: "https://" }],
    },
  ],
  contributing: [
    { kind: "choice", key: "columns", label: ["Columns", "Столбцы"], options: COLUMNS.slice(0, 4), fallback: 0 },
    {
      kind: "list", key: "cards", label: ["Panels", "Панели"], add: ["Add panel", "Добавить панель"], fresh: () => ({ icon: "star", title: "", text: "" }), main: "title", hint: ["Heading", "Заголовок"], icon: "icon",
      fields: [{ kind: "text", key: "text", label: L.text, rows: 3 }, { kind: "text", key: "url", label: L.link, hint: "https://" }],
    },
  ],
  text: [
    { kind: "text", key: "markdown", label: L.text, rows: 11 },
    { kind: "note", text: ["Markdown: # heading, - list, 1. steps, **bold**, *italic*, `code`, > quote, ``` code block, and > [!NOTE], [!TIP], [!IMPORTANT], [!WARNING], [!CAUTION]. In the Quote layout the last paragraph is the author.", "Markdown: # заголовок, - список, 1. шаги, **жирный**, *курсив*, `код`, > цитата, ``` блок кода, а также > [!NOTE], [!TIP], [!IMPORTANT], [!WARNING], [!CAUTION]. В виде цитаты последний абзац становится автором."] },
  ],
  table: [
    { kind: "text", key: "rows", label: ["Rows", "Строки"], rows: 9, mono: true, hint: "Feature | Us | Others" },
    { kind: "note", text: ["One row per line, cells split with |. The first line is the header. A cell that only says yes or no becomes a mark.", "Одна строка на ряд, ячейки разделяет |. Первая строка служит шапкой. Ячейка со словом да или нет превращается в значок."] },
  ],
  progress: [
    {
      kind: "list", key: "items", label: ["Bars", "Полосы"], add: ["Add bar", "Добавить полосу"], fresh: () => ({ label: "", value: "50" }), main: "label", hint: L.label, beside: { key: "value", hint: ["0 to 100", "0 до 100"] },
      fields: [{ kind: "text", key: "note", label: ["Second line", "Вторая строка"] }],
    },
  ],
  commands: [
    { kind: "choice", key: "copy", label: ["Copying", "Копирование"], options: [["button", ["Copy button", "Кнопка"]], ["block", ["GitHub code block", "Блок кода GitHub"]], ["none", ["Off", "Нет"]]], fallback: "button" },
    { kind: "note", text: ["The copy button is a small picture of its own. A README cannot run code, so on GitHub it opens a page that copies the text and goes back. The GitHub block repeats the commands under the card, with GitHub's own button that appears on hover.", "Кнопка копирования лежит в README отдельной картинкой. Код в README не выполняется, поэтому на GitHub она открывает страницу, которая копирует текст и возвращает назад. Блок GitHub повторяет команды под карточкой, со своей кнопкой, которая появляется при наведении."] },
    {
      kind: "list", key: "groups", label: ["Blocks", "Блоки"], add: ["Add block", "Добавить блок"], fresh: () => ({ label: "", language: "bash", lines: [] }), main: "label", hint: ["Block name", "Название блока"], open: true,
      fields: [
        { kind: "lines", key: "lines", label: ["Lines", "Строки"], hint: "npm install" },
        { kind: "text", key: "language", label: ["Language", "Язык"], hint: "bash, ts, python…", mono: true },
        { kind: "text", key: "caption", label: ["Text above", "Текст над блоком"] },
      ],
    },
    { kind: "note", text: ["Shell blocks get a $ prompt, and lines that start with # are comments. Other languages are shown as written.", "Для командной строки ставится $, строки с # считаются комментариями. Остальные языки показаны как есть."] },
  ],
  shortcuts: [
    {
      kind: "list", key: "items", label: ["Shortcuts", "Сочетания"], add: ["Add shortcut", "Добавить сочетание"], fresh: () => ({ keys: "", label: "" }), main: "keys", hint: ["Ctrl+K", "Ctrl+K"], beside: { key: "label", hint: ["What it does", "Что делает"] },
      fields: [],
    },
  ],
  languages: [
    { kind: "choice", key: "count", label: ["At most", "Не больше"], options: [[3, ["3", "3"]], [5, ["5", "5"]], [8, ["8", "8"]]], fallback: 8 },
    { kind: "text", key: "skip", label: ["Leave out", "Не показывать"], hint: "HTML, Shell" },
    { kind: "note", text: ["The languages come from GitHub and stay current on their own.", "Языки берутся с GitHub и обновляются сами."] },
  ],
  activity: [
    { kind: "choice", key: "weeks", label: ["Weeks", "Недели"], options: [[12, ["12", "12"]], [26, ["26", "26"]], [39, ["39", "39"]], [52, ["52", "52"]]], fallback: 52, when: (x) => (x.layout ?? "heatmap") === "heatmap" },
    { kind: "choice", key: "cell", label: ["Cells", "Ячейки"], options: [["round", ["Round", "Круглые"]], ["square", ["Square", "Квадратные"]], ["dot", ["Dots", "Точки"]]], fallback: "round", when: (x) => (x.layout ?? "heatmap") === "heatmap" },
    { kind: "switch", key: "legend", label: ["Show the legend", "Показывать легенду"], fallback: true, when: (x) => (x.layout ?? "heatmap") === "heatmap" },
    { kind: "choice", key: "days", label: ["Days", "Дни"], options: [[14, ["14", "14"]], [30, ["30", "30"]], [60, ["60", "60"]], [90, ["90", "90"]]], fallback: 30, when: (x) => x.layout === "bars" },
    { kind: "choice", key: "months", label: ["Months", "Месяцы"], options: [[3, ["3", "3"]], [6, ["6", "6"]], [12, ["12", "12"]]], fallback: 12, when: (x) => x.layout === "months" },
    { kind: "switch", key: "values", label: ["Show the numbers", "Показывать числа"], fallback: true, when: (x) => x.layout === "months" },
    { kind: "text", key: "weekdays", label: ["Weekday letters from Sunday", "Буквы дней недели с воскресенья"], hint: "SMTWTFS", when: (x) => x.layout === "calendar" },
  ],
  cta: [
    { kind: "text", key: "body", label: L.text, rows: 3 },
    { kind: "choice", key: "align", label: ["Placement", "Расположение"], options: [["left", ["Left", "Слева"]], ["center", ["Center", "По центру"]]], fallback: "left" },
    {
      kind: "list", key: "buttons", label: ["Buttons", "Кнопки"], add: ["Add button", "Добавить кнопку"], fresh: () => ({ label: "", url: "{{repo_url}}", style: "tonal" }), main: "label", hint: L.label,
      fields: [{ kind: "text", key: "url", label: L.link }, { kind: "choice", key: "style", label: ["Style", "Стиль"], options: BUTTON_STYLES, fallback: "tonal" }],
    },
  ],
  links: [
    {
      kind: "list", key: "items", label: ["Links", "Ссылки"], add: ["Add link", "Добавить ссылку"], fresh: () => ({ icon: "link", label: "", url: "{{repo_url}}" }), main: "label", hint: L.label, icon: "icon",
      fields: [{ kind: "text", key: "url", label: L.link }],
    },
  ],
  license: [{ kind: "text", key: "name", label: ["License name", "Название лицензии"], hint: "{{license}}" }, { kind: "text", key: "text", label: L.text, rows: 3 }, { kind: "text", key: "url", label: L.link, hint: "{{repo_url}}/blob/{{branch}}/LICENSE" }],
};

const LIMIT: Record<string, number> = { buttons: 3 };

function Choice<T extends string | number>({ value, options, onChange }: { value: T; options: [T, Pair][]; onChange: (v: T) => void }) {
  const words = useWords();
  return (
    <div className="chips-wrap">
      {options.map(([v, name]) => (
        <button key={v} type="button" className={`filter-chip${v === value ? " on" : ""}`} aria-pressed={v === value} onClick={() => onChange(v)}>
          {words(name)}
        </button>
      ))}
    </div>
  );
}

function FormFields({ fields, data, root, up, t }: { fields: FormField[]; data: Values; root: Values; up: (v: Values) => void; t: Dict }) {
  const words = useWords();
  return (
    <>
      {fields.map((f, n) => {
        if (f.when && !f.when(root)) return null;
        if (f.kind === "note") return <p key={n} className="note">{words(f.text)}</p>;
        if (f.kind === "text") return <Field key={n} label={words(f.label)} value={String(data[f.key] ?? "")} placeholder={f.hint} multiline={!!f.rows} rows={f.rows} mono={f.mono} onChange={(v) => up({ [f.key]: v })} />;
        if (f.kind === "lines") {
          const lines: string[] = data[f.key] ?? [];
          return <Field key={n} label={words(f.label)} value={lines.join("\n")} placeholder={f.hint} multiline mono rows={Math.min(14, Math.max(3, lines.length + 1))} onChange={(v) => up({ [f.key]: v === "" ? [] : v.split("\n") })} />;
        }
        if (f.kind === "switch") return <Switch key={n} label={words(f.label)} value={data[f.key] ?? f.fallback ?? false} onChange={(v) => up({ [f.key]: v })} />;
        if (f.kind === "choice") {
          return (
            <div key={n} className="field">
              <span className="field-label">{words(f.label)}</span>
              <Choice value={data[f.key] ?? f.fallback} options={f.options} onChange={(v) => up({ [f.key]: v })} />
            </div>
          );
        }
        return <FormList key={n} field={f} items={data[f.key] ?? []} root={root} onChange={(v) => up({ [f.key]: v })} t={t} />;
      })}
    </>
  );
}

function FormList({ field, items, root, onChange, t }: { field: Extract<FormField, { kind: "list" }>; items: Values[]; root: Values; onChange: (v: Values[]) => void; t: Dict }) {
  const words = useWords();
  const keys = useKeys(items.length);
  const [fresh, setFresh] = useState(-1);
  const byKey = new Map(keys.current.map((k, i) => [k, items[i]]));
  const reorder = (next: string[]) => {
    keys.current = next;
    onChange(next.map((k) => byKey.get(k)!));
  };
  const name = words(field.label);
  return (
    <div className="form-list">
      {name && <h3>{name}</h3>}
      <Reorder.Group axis="y" values={keys.current} onReorder={reorder} as="div" className="rows">
        <AnimatePresence initial={false}>
          {keys.current.map((k, i) => (
            <FormRow key={k} id={k} field={field} item={items[i]} root={root} t={t} start={!!field.open || fresh === i}
              onChange={(v) => onChange(items.map((x, j) => (j === i ? { ...x, ...v } : x)))}
              onRemove={() => {
                keys.current = keys.current.filter((x) => x !== k);
                onChange(items.filter((_, j) => j !== i));
              }}
            />
          ))}
        </AnimatePresence>
      </Reorder.Group>
      {items.length < (LIMIT[field.key] ?? 40) && (
        <Button kind={field.open ? "text" : "tonal"} icon="add" onClick={() => { setFresh(items.length); onChange([...items, field.fresh()]); }}>
          {words(field.add)}
        </Button>
      )}
    </div>
  );
}

function FormRow({ id, field, item, root, start, onChange, onRemove, t }: { id: string; field: Extract<FormField, { kind: "list" }>; item: Values; root: Values; start: boolean; onChange: (v: Values) => void; onRemove: () => void; t: Dict }) {
  const words = useWords();
  const controls = useDragControls();
  const [open, setOpen] = useState(start);
  return (
    <Reorder.Item value={id} as="div" className={`form-row${field.open ? " group" : ""}${open ? " open" : ""}`} dragListener={false} dragControls={controls} initial={{ opacity: 0, scale: 0.94 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.94 }} transition={spring} whileDrag={{ scale: 1.02, zIndex: 5 }}>
      <div className="form-row-head">
        <span className="grip" onPointerDown={(e) => controls.start(e)} title={t.move}>
          <Glyph name="drag_indicator" size={18} />
        </span>
        {field.icon && <IconSelect value={item[field.icon]} onChange={(icon) => onChange({ [field.icon!]: icon })} t={t} />}
        <TagInput className="row-input" value={String(item[field.main] ?? "")} placeholder={words(field.hint)} label={words(field.hint)} onChange={(v) => onChange({ [field.main]: v })} />
        {field.beside && <TagInput className="row-input" value={String(item[field.beside.key] ?? "")} placeholder={words(field.beside.hint)} label={words(field.beside.hint)} onChange={(v) => onChange({ [field.beside!.key]: v })} />}
        {field.fields.length > 0 && (
          <motion.span className="form-row-more" animate={{ rotate: open ? 180 : 0 }} transition={bouncy}>
            <IconButton icon="keyboard_arrow_down" title={t.more} onClick={() => setOpen(!open)} />
          </motion.span>
        )}
        <IconButton icon="close" title={t.remove} onClick={onRemove} />
      </div>
      <AnimatePresence initial={false}>
        {open && field.fields.length > 0 && (
          <motion.div className="form-row-body" initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={spring}>
            <FormFields fields={field.fields} data={item} root={root} up={onChange} t={t} />
          </motion.div>
        )}
      </AnimatePresence>
    </Reorder.Item>
  );
}

// Layouts, with an icon that hints at the arrangement.
const LAYOUTS: Record<string, [string, Pair]> = {
  tiles: ["grid_view", ["Tiles", "Плитки"]], big: ["format_size", ["Big", "Крупно"]], strip: ["label", ["Strip", "Строка"]],
  rows: ["view_agenda", ["Rows", "Строки"]], columns: ["view_column", ["Two columns", "Два столбца"]], cards: ["grid_view", ["Cards", "Карточки"]],
  steps: ["format_list_numbered", ["Steps", "Шаги"]], checks: ["checklist", ["Checklist", "Чек-лист"]], chips: ["label", ["Chips", "Чипы"]],
  carousel: ["view_carousel", ["Carousel", "Карусель"]], fade: ["contrast", ["Fade", "Растворение"]], deck: ["layers", ["Deck", "Стопка"]], flow: ["view_column", ["Spotlight", "В фокусе"]],
  film: ["splitscreen_right", ["Film strip", "Лента"]], reveal: ["arrow_forward", ["Wipe", "Шторка"]], window: ["desktop_windows", ["Browser", "Браузер"]], grid: ["grid_view", ["Grid", "Сетка"]], wide: ["crop_landscape", ["Wide", "Широкие"]], phones: ["mobile", ["Phones", "Телефоны"]],
  panels: ["view_agenda", ["Panels", "Панели"]], terminal: ["terminal", ["Terminal", "Терминал"]],
  auto: ["view_column", ["Auto", "Авто"]], bar: ["splitscreen", ["One bar", "Одна полоса"]], donut: ["donut_large", ["Ring", "Кольцо"]],
  rings: ["track_changes", ["Rings", "Кольца"]], bubbles: ["bubble_chart", ["Bubbles", "Пузыри"]], dots: ["grid_view", ["Dots", "Точки"]],
  feature: ["star", ["One up front", "Один впереди"]], heatmap: ["grid_view", ["Map", "Карта"]], bars: ["bar_chart", ["Days", "Дни"]], months: ["trending_up", ["Months", "Месяцы"]], calendar: ["calendar_month", ["Three weeks", "Три недели"]],
  note: ["notes", ["Text", "Текст"]], lead: ["format_size", ["Large", "Крупный"]], quote: ["format_quote", ["Quote", "Цитата"]],
  stack: ["view_agenda", ["Stacked", "Столбцом"]], banner: ["crop_landscape", ["Banner", "Баннер"]],
};

// Where a layout goes by another name in one type.
const OWN: typeof LAYOUTS = {
  "languages.columns": ["bar_chart", ["Columns", "Столбцы"]],
  "projects.rows": ["view_agenda", ["List", "Список"]],
};

function LayoutPicker({ type, data, up }: { type: CardType; data: Values; up: (v: Values) => void }) {
  const words = useWords();
  const options = CARDS[type].layouts;
  if (!options) return null;
  const value = data.layout ?? options[0];
  return (
    <div className="layouts" role="radiogroup">
      {options.map((id) => (
        <button key={id} type="button" role="radio" aria-checked={value === id} className={`layout-opt${value === id ? " on" : ""}`} onClick={() => up({ layout: id })}>
          <Glyph name={(OWN[`${type}.${id}`] ?? LAYOUTS[id])[0]} size={22} />
          <span>{words((OWN[`${type}.${id}`] ?? LAYOUTS[id])[1])}</span>
        </button>
      ))}
    </div>
  );
}

export interface InspectorEnv {
  c: Config;
  card: RepoCard;
  set: (fn: (c: Config) => Config) => void;
  t: Dict;
  d: Data;
  shots: Record<string, string>;
  onFetchTree: (sectionId: string) => void;
  treeBusy: boolean;
  todos: Todos;
  todoBusy: boolean;
  onReadTodos: () => void;
  onRemove: () => void;
}

// Where a list takes its items from: typed here, or the to-do file of the repository.
function ListSource({ data, up, env }: { data: ListData; up: (v: Values) => void; env: InspectorEnv }) {
  const { t, todos, todoBusy, onReadTodos } = env;
  const auto = data.source === "todo";
  const files = auto ? todoSources(data, todos) : [];
  return (
    <Section title={t.listSource}>
      <Segmented value={auto ? "todo" : "manual"} onChange={(source) => up({ source, ...(source === "todo" ? { layout: "checks" } : {}) })} options={[["manual", t.listManual], ["todo", t.listTodo]]} />
      {auto && (
        <>
          <Field label={t.todoFiles} value={data.files ?? ""} placeholder="TODO.md, docs/ROADMAP.md" onChange={(v) => up({ files: v })} />
          <Switch label={t.todoHideDone} value={!!data.hideDone} onChange={(hideDone) => up({ hideDone })} />
          <p className={`note${!todoBusy && !files.length ? " bad" : ""}`} role="status">{todoBusy ? t.todoReading : files.length ? t.todoFound.replace("{file}", files.join(", ")) : t.todoMissing}</p>
          <p className="note">{t.todoNote}</p>
          <Button kind="tonal" icon="sync" onClick={onReadTodos} disabled={todoBusy}>{t.todoAgain}</Button>
        </>
      )}
    </Section>
  );
}

// The content of one section, whichever card it is in.
function SectionForm({ id, type, data, up, env }: { id: string; type: CardType; data: RepoCard["data"]; up: (v: Values) => void; env: InspectorEnv }) {
  const { t, c, shots } = env;
  const words = useWords();
  if (type === "hero") return <HeroBody h={data as Config["hero"]} c={c} up={(v) => up(v as Values)} t={t} />;
  if (type === "socials") return <SocialsCardEditor data={data as Config["socials"]} up={up} t={t} />;
  if (type === "buttons") return <ButtonsCardEditor data={data as Config["buttons"]} up={up} t={t} />;
  if (type === "divider") return <DividerCardEditor data={data as never} up={up} t={t} />;
  return (
    <>
      {CARDS[type].layouts && (
        <Section title={t.layout}>
          <LayoutPicker type={type} data={data as Values} up={up} />
        </Section>
      )}
      {type === "tiles" && (
        <>
          <TilesCard data={data as TilesData} mode={c.mode} up={up} t={t} />
          <Section title={words(["Columns", "Столбцы"])}>
            <Choice value={(data as TilesData).columns ?? 0} options={COLUMNS} onChange={(columns) => up({ columns })} />
          </Section>
        </>
      )}
      {type === "projects" && <ProjectsEditor data={data as ProjectsData} d={env.d} up={up as never} t={t} />}
      {type === "gallery" && <GalleryCardEditor data={data as GalleryData} up={up} shots={shots} t={t} />}
      {type === "tree" && <TreeCardEditor data={data as TreeData} up={up} t={t} busy={env.treeBusy} onFetch={() => env.onFetchTree(id)} />}
      {type === "list" && c.mode === "repo" && <ListSource data={data as ListData} up={up} env={env} />}
      {FORMS[type] && !(type === "list" && (data as ListData).source === "todo") && (
        <Section>
          <FormFields fields={FORMS[type]!} data={data as Values} root={data as Values} up={up} t={t} />
        </Section>
      )}
    </>
  );
}

const SURFACES: [NonNullable<CardLook["surface"]>, Pair][] = [["low", ["Soft", "Мягкий"]], ["high", ["Raised", "Плотный"]], ["tint", ["Tinted", "Цветной"]], ["solid", ["Solid", "Яркий"]], ["outline", ["Outline", "Контур"]], ["none", ["None", "Без фона"]]];
const HEADINGS: [NonNullable<CardLook["heading"]>, Pair][] = [["badge", ["With icon", "С иконкой"]], ["plain", ["Plain", "Простой"]], ["large", ["Large", "Крупный"]], ["none", ["Hidden", "Скрыт"]]];
const CORNERS: [NonNullable<CardLook["corner"]>, Pair][] = [["round", ["Round", "Круглые"]], ["soft", ["Soft", "Мягкие"]], ["square", ["Square", "Прямые"]]];
const ACCENTS: [NonNullable<CardLook["accent"]>, Pair][] = [["primary", ["Main", "Основной"]], ["secondary", ["Second", "Второй"]], ["tertiary", ["Third", "Третий"]]];

function Design({ env, up }: { env: InspectorEnv; up: (v: Partial<RepoCard>) => void }) {
  const { card, t, set } = env;
  const words = useWords();
  const look = card.look ?? {};
  const upLook = (v: Partial<CardLook>) => up({ look: { ...look, ...v } });
  const heading = look.heading ?? "badge";
  return (
    <>
      <Section title={t.lookWidth}>
        <div className="layouts" role="radiogroup">
          {(["full", "half"] as const).map((w) => (
            <button key={w} type="button" role="radio" aria-checked={(look.width ?? "full") === w} className={`layout-opt${(look.width ?? "full") === w ? " on" : ""}`} onClick={() => upLook({ width: w })}>
              <Glyph name={w === "full" ? "width_full" : "splitscreen_right"} size={22} />
              <span>{w === "full" ? t.lookFull : t.lookHalf}</span>
            </button>
          ))}
        </div>
        {look.width === "half" && <p className="note">{t.lookHalfNote}</p>}
      </Section>
      <Section title={t.lookSurface}>
        <div className="surfaces" role="radiogroup" data-accent={look.accent ?? "primary"}>
          {SURFACES.map(([id, name]) => (
            <button key={id} type="button" role="radio" aria-checked={(look.surface ?? "low") === id} className={`surface-opt${(look.surface ?? "low") === id ? " on" : ""}`} onClick={() => upLook({ surface: id })}>
              <span className={`surface-swatch ${id}`}><i /><b /><b /></span>
              <span>{words(name)}</span>
            </button>
          ))}
        </div>
        <div className="accents" role="radiogroup" aria-label={t.lookAccent}>
          <span className="field-label">{t.lookAccent}</span>
          {ACCENTS.map(([id, name]) => (
            <button key={id} type="button" role="radio" aria-checked={(look.accent ?? "primary") === id} aria-label={words(name)} title={words(name)} className={`accent-opt ${id}${(look.accent ?? "primary") === id ? " on" : ""}`} onClick={() => upLook({ accent: id })}>
              {(look.accent ?? "primary") === id && <Glyph name="check" size={18} />}
            </button>
          ))}
        </div>
      </Section>
      <Section title={t.lookHeading}>
        <Choice value={heading} options={HEADINGS} onChange={(v) => upLook({ heading: v })} />
        {heading !== "none" && <Segmented value={look.align ?? "left"} onChange={(align) => upLook({ align })} options={[["left", t.aligns.left], ["center", t.aligns.center]]} />}
        {heading === "badge" && (
          <>
            <div className="inline">
              <span className="field-label">{t.icon}</span>
              <IconSelect value={look.icon || (card.type === "cta" && (card.data as { icon?: string }).icon) || CARDS[card.type].icon} onChange={(icon) => upLook({ icon })} t={t} />
              {look.icon && <Button kind="text" onClick={() => upLook({ icon: undefined })}>{t.auto}</Button>}
            </div>
            <ShapePicker value={look.shape} onChange={(shape) => upLook({ shape })} allowAuto autoLabel={t.auto} />
          </>
        )}
      </Section>
      <Section title={t.lookCorners}>
        <Choice value={look.corner ?? "round"} options={CORNERS} onChange={(corner) => upLook({ corner })} />
      </Section>
      <Section title={t.lookReadme}>
        <Field label={t.lookLink} value={look.url ?? ""} placeholder="{{repo_url}}" onChange={(url) => upLook({ url: url || undefined })} />
      </Section>
      <div className="inline wrap">
        <Button kind="tonal" icon="format_paint" onClick={() => set((c) => ({ ...c, cards: (c.cards ?? []).map((k) => (CARDS[k.type].section ? { ...k, look: { ...k.look, surface: look.surface, accent: look.accent, heading: look.heading, align: look.align, corner: look.corner } } : k)) }))}>{t.lookAll}</Button>
        <Button kind="text" icon="restart_alt" onClick={() => up({ look: undefined })}>{t.lookReset}</Button>
      </div>
    </>
  );
}

// Further sections inside the card: each one is a full card type of its own.
function Parts({ env, up }: { env: InspectorEnv; up: (v: Partial<RepoCard>) => void }) {
  const { card, t } = env;
  const parts = card.parts ?? [];
  const [picking, setPicking] = useState(false);
  const [opened, setOpened] = useState<string | null>(null);
  const setParts = (next: CardPart[]) => up({ parts: next.length ? next : undefined });
  const byId = new Map(parts.map((x) => [x.id, x]));
  const { lang } = useContext(TagContext);
  const mode = env.c.mode;
  const add = (type: CardType) => {
    const id = newCardId();
    setParts([...parts, { id, type, title: defaultTitle(type, lang), data: starter(type, lang, mode) }]);
    setOpened(id);
    setPicking(false);
  };
  return (
    <Section title={t.parts}>
      {!parts.length && !picking && <p className="note">{t.partsNote}</p>}
      <Reorder.Group axis="y" as="div" className="rows" values={parts.map((x) => x.id)} onReorder={(ids: string[]) => setParts(ids.map((id) => byId.get(id)!))}>
        {parts.map((part) => (
          <PartRow key={part.id} part={part} env={env} open={opened === part.id} onOpen={() => setOpened(opened === part.id ? null : part.id)}
            onChange={(v) => setParts(parts.map((x) => (x.id === part.id ? { ...x, ...v } : x)))}
            onRemove={() => setParts(parts.filter((x) => x.id !== part.id))}
          />
        ))}
      </Reorder.Group>
      <Button kind="tonal" icon={picking ? "close" : "add"} onClick={() => setPicking(!picking)}>{picking ? t.cancel : t.partsAdd}</Button>
      <AnimatePresence initial={false}>
        {picking && (
          <motion.div className="part-types" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }} transition={spring}>
            {SECTION_TYPES.filter((type) => fitsMode(type, mode)).map((type) => (
              <button key={type} type="button" className="layout-opt" onClick={() => add(type)}>
                <Glyph name={CARDS[type].icon} size={22} />
                <span>{t.cardTypes[type]}</span>
              </button>
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </Section>
  );
}

function PartRow({ part, env, open, onOpen, onChange, onRemove }: { part: CardPart; env: InspectorEnv; open: boolean; onOpen: () => void; onChange: (v: Partial<CardPart>) => void; onRemove: () => void }) {
  const { t } = env;
  const words = useWords();
  const controls = useDragControls();
  return (
    <Reorder.Item value={part.id} as="div" className={`form-row group${open ? " open" : ""}`} dragListener={false} dragControls={controls} transition={spring}>
      <div className="form-row-head">
        <span className="grip" onPointerDown={(e) => controls.start(e)} title={t.move}><Glyph name="drag_indicator" size={18} /></span>
        <button type="button" className="part-name" aria-expanded={open} onClick={onOpen}>
          <Glyph name={CARDS[part.type].icon} size={20} />
          <span>{t.cardTypes[part.type]}</span>
        </button>
        <motion.span className="form-row-more" animate={{ rotate: open ? 180 : 0 }} transition={bouncy}>
          <IconButton icon="keyboard_arrow_down" title={t.more} onClick={onOpen} />
        </motion.span>
        <IconButton icon="close" title={t.remove} onClick={onRemove} />
      </div>
      {open && (
        <div className="form-row-body">
          <Field label={words(["Section heading", "Заголовок раздела"])} value={part.title ?? ""} onChange={(title) => onChange({ title })} />
          <SectionForm id={part.id} type={part.type} data={part.data} up={(v) => onChange({ data: { ...(part.data as Values), ...v } as CardPart["data"] })} env={env} />
        </div>
      )}
    </Reorder.Item>
  );
}

// The tab stays as it was when another card is picked.
type Tab = "content" | "design";
let lastTab: Tab = "content";

// The editor of one card: what it says on one tab, how it looks on the other.
export function CardInspector(env: InspectorEnv) {
  const { card, set, t } = env;
  const [tab, setTabState] = useState(lastTab);
  const setTab = (v: Tab) => {
    lastTab = v;
    setTabState(v);
  };
  const framed = !!CARDS[card.type].section;
  const up = (v: Partial<RepoCard>) => set((c) => ({ ...c, cards: (c.cards ?? []).map((k) => (k.id === card.id ? { ...k, ...v } : k)) }));
  // Built on the card as it is at that moment, so an upload that finishes late does not undo newer edits.
  const upData = (v: Values) => set((c) => ({ ...c, cards: (c.cards ?? []).map((k) => (k.id === card.id ? { ...k, data: { ...(k.data as Values), ...v } as RepoCard["data"] } : k)) }));
  let body: ReactNode;
  if (framed && tab === "design") body = <Design env={env} up={up} />;
  else {
    body = (
      <>
        {framed && (
          <Section>
            <Field label={t.cardTitleLabel} value={card.title ?? ""} onChange={(title) => up({ title })} />
            <Field label={t.cardNote} value={card.note ?? ""} placeholder={t.cardNoteHint} onChange={(note) => up({ note: note || undefined })} />
          </Section>
        )}
        <SectionForm id={card.id} type={card.type} data={card.data} up={upData} env={env} />
        {framed && <Parts env={env} up={up} />}
      </>
    );
  }
  return (
    <>
      {framed && <Segmented value={tab} onChange={setTab} options={[["content", t.tabContent], ["design", t.tabDesign]]} />}
      {body}
      {card.type !== "hero" && (
        <div className="sheet-foot">
          <Button kind="tonal" icon="content_copy" onClick={() => set((c) => ({ ...c, cards: (c.cards ?? []).flatMap((k) => (k.id === card.id ? [k, duplicate(k)] : [k])) }))}>{t.duplicate}</Button>
          <Button kind="text" icon={card.hidden ? "visibility" : "visibility_off"} onClick={() => up({ hidden: !card.hidden })}>{card.hidden ? t.show : t.hide}</Button>
          <Button kind="text" icon="delete" onClick={env.onRemove}>{t.remove}</Button>
        </div>
      )}
    </>
  );
}
