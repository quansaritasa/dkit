// TypeScript declarations for @quansaritasa/dkit

export type OS = "mac" | "win" | "linux" | "other";
export const os: OS;

export type Intent = "primary" | "success" | "warn" | "danger" | "info" | "neutral";
export const INTENTS: readonly Intent[];

// ---------- Transport ----------
export interface Transport {
  name: string;
  call(method: string, args?: unknown): Promise<unknown>;
  listen?(event: string, cb: (data: unknown) => void): void;
  close?(): void;
}

export function setTransport(t: Transport | null): void;
export function electronTransport(api?: { call(method: string, argsJSON: string): Promise<string>; on(event: string, cb: (data: unknown) => void): () => void }): Transport;
export function tauriTransport(api?: { core: { invoke(cmd: string, args: Record<string, unknown>): Promise<string> }; event: { listen(name: string, cb: (e: { payload: unknown }) => void): Promise<() => void> } }): Transport;
export function wailsTransport(runtime: { Call: { ByName(bridge: string, method: string, argsJSON: string): Promise<string> }; Events: { On(name: string, cb: (ev: { data: unknown }) => void): (() => void) | void } }, bridge: string): Transport;
export function httpTransport(base?: string): Transport;
export function transportName(): Promise<string>;
export function call<T = unknown>(method: string, args?: unknown): Promise<T>;
export function on<T = unknown>(event: string, fn: (data: T) => void): () => void;

// ---------- DOM & Core ----------
export type Child = Node | string | number | boolean | null | undefined | Child[];
export interface ElProps extends Record<string, unknown> {
  attrs?: Record<string, string | number | boolean | null | undefined>;
}

export function el<K extends keyof HTMLElementTagNameMap>(tag: K, props?: ElProps | null, ...kids: Child[]): HTMLElementTagNameMap[K];
export function el(tag: string, props?: ElProps | null, ...kids: Child[]): HTMLElement;
export function mods(base: string, words?: string): string;
export const iconNames: readonly string[];
export function icon(name: string, cls?: string): HTMLSpanElement;
export function btn(variants?: string, iconName?: string | null, label?: string | null, props?: ElProps): HTMLButtonElement;
export function iconBtn(variants: string | undefined, iconName: string, label: string, props?: ElProps): HTMLButtonElement;
export function caret(open?: boolean): HTMLSpanElement;
export function busy<T>(button: HTMLElement, promise: Promise<T>): Promise<T>;
export function copyBtn(label: string, getText: string | (() => string), props?: ElProps): HTMLButtonElement;

// ---------- Words ----------
export type TextKey = "ok" | "cancel" | "close" | "done" | "open" | "previous" | "next" | "remove" | "maximize" | "restore" | "copied" | "copyFailed" | "switchTheme" | "fontSample" | "search" | "searchName" | "noMatch" | "select" | "clearAll" | "more" | "pages" | "rating" | "stars" | "pickDate" | "pickRange" | "today" | "shortcuts" | "showShortcuts" | "general" | "thenKey" | "command" | "openPalette" | "recent" | "typing" | "drawer" | "resizeDrawer" | "settings" | "searchSettings" | "resizeColumn" | "resizePane" | "selectRow" | "selectAllRows" | "table" | "series" | "value" | "total" | "chart" | "trend" | "noTrend" | "when" | "then" | "toggleBranches" | "addBelow" | "addBranch" | "removeBranch" | "fileType" | "fileSize" | "fileCount" | "fileCountOne";
/** Reword or translate what the controls show and read out; call it before building them. Returns every word. */
export function text(words?: Partial<Record<TextKey, string>>): Record<TextKey, string>;

// ---------- Format & Store ----------
export function fmtDur(sec: number): string;
export function fmtNum(n: number, opts?: Intl.NumberFormatOptions): string;
export function statusClass(status: string): string;
export function statusPill(status: string): HTMLSpanElement;
export const store: {
  get<T = unknown>(key: string, fallback?: T): T;
  set(key: string, value: unknown): void;
  del(key: string): void;
};

// ---------- Theme, Dialog, Toast, Markdown, Shortcuts ----------
export const theme: {
  readonly list: string[];
  readonly isDark: boolean;
  get(): string;
  set(name: string): void;
  next(): void;
  button(props?: ElProps): HTMLButtonElement;
};

/** User overrides on top of any skin (css/custom.css). Colours are CSS colour strings; bw and depth are px (depth = the largest shadow y offset); radius and scale are multipliers. */
export interface CustomValues {
  text?: string; bg?: string; panel?: string; head?: string; accent?: string; line?: string;
  /** table (k-table, k-vtable): header text and band, row, alternate (striped) row, row text, hover and selected text and fill */
  thtext?: string; thbg?: string; rowbg?: string; altbg?: string; rowtext?: string; hovtext?: string; hovbg?: string; seltext?: string; selbg?: string;
  /** line colour of the k-sel-corners / k-sel-glow / k-sel-inglow selected styles (--k-sel-color) */
  sel?: string;
  bw?: number; depth?: number; radius?: number; scale?: number;
}
export const customKeys: Record<keyof CustomValues, "color" | "px" | "number">;
export const custom: {
  readonly keys: typeof customKeys;
  get(): CustomValues;
  /** Merge; null or "" clears a key. Saved in localStorage "kit-custom"; fires "kit:custom". */
  set(values: { [K in keyof CustomValues]?: CustomValues[K] | null | "" }): void;
  reset(): void;
  /** CSS text (a :root block plus the data-k-custom note) an app can ship instead of runtime calls. */
  css(): string;
};

export interface DialogButton<T = unknown> {
  label: string;
  value: T;
  variants?: string;
  icon?: string;
}
export interface DialogOptions<T = unknown> {
  title?: string;
  body?: Node | string;
  buttons?: DialogButton<T>[];
  size?: "" | "sm" | "lg";
  movable?: boolean;
  resizable?: boolean;
  focusInput?: boolean;
  chrome?: OverlayChrome;
}
/** Makes a box movable by its head and, with resize, resizable by a corner grip. Works on a page's own markup. */
export function windowize<H extends HTMLElement>(box: HTMLElement, head: H, opts?: { resize?: boolean }): H;
export function dialog<T = unknown>(opts?: DialogOptions<T>): Promise<T | null>;
export function confirm(message: string, opts?: { title?: string; ok?: string; cancel?: string; danger?: boolean; chrome?: OverlayChrome }): Promise<boolean>;

export type ToastPosition = "top-left" | "top-center" | "top-right" | "bottom-left" | "bottom-center" | "bottom-right";
export interface ToastFn {
  (msg: string, intent?: string, ms?: number): HTMLDivElement;
  config(opts?: { position?: ToastPosition; ms?: number; max?: number }): { position: ToastPosition; ms: number; max: number };
}
export const toast: ToastFn;

export function frontmatterBlock(text: string): string;
export function markdown(key: string, text: string, props?: ElProps & { frontmatter?: "block" }): HTMLDivElement;

export interface ShortcutSpec {
  keys: string;
  label?: string;
  group?: string;
  run: (e: KeyboardEvent) => void;
  when?: (e?: KeyboardEvent) => boolean;
  allowInInput?: boolean;
}
export const shortcuts: {
  register(spec: ShortcutSpec): () => void;
  help(): Promise<unknown>;
};

// ---------- Controls ----------
export type MenuEntry<T = unknown> =
  | { sep: true }
  | { title: string }
  | { label: string; value?: T; icon?: string; hint?: string; badge?: string; more?: boolean; feature?: boolean; danger?: boolean; disabled?: boolean; checked?: boolean; font?: string; sub?: MenuEntry<T>[] };
export interface MenuOptions<T = unknown> {
  align?: "start" | "end" | "side";
  search?: boolean;
  keepOpen?: boolean;
  minWidth?: number;
  title?: string | Node;
  onPick?: (value: T, item: MenuEntry<T>) => void;
  onActive?: (item: MenuEntry<T> | null, row: HTMLElement | null) => void;
  chrome?: OverlayChrome;
}
export function menu<T = unknown>(anchor: Element | { x: number; y: number; from?: Element }, items: MenuEntry<T>[], opts?: MenuOptions<T>): Promise<T | null>;
export function dropdown<T = unknown, E extends HTMLElement = HTMLElement>(button: E, items: MenuEntry<T>[] | (() => MenuEntry<T>[]), onSelect?: (value: T) => void, opts?: MenuOptions<T>): E & { destroy(): void };
export function contextMenu<T = unknown, E extends HTMLElement = HTMLElement>(target: E, items: MenuEntry<T>[] | ((e: MouseEvent) => MenuEntry<T>[]), onSelect?: (value: T, e: MouseEvent) => void, opts?: Omit<MenuOptions<T>, "title"> & { title?: string | Node | ((e: MouseEvent) => string | Node) }): E & { destroy(): void };

export function popover(anchor: Element, content: Child, opts?: { align?: "start" | "end"; onClose?: () => void; focusInput?: boolean; label?: string; title?: string; foot?: Child; chrome?: OverlayChrome }): () => void;

export type PickerOption<T = string> = T | { label: string; value: T; disabled?: boolean };
export interface PickerOptions<T = string> {
  options?: PickerOption<T>[];
  value?: T | null;
  search?: boolean;
  placeholder?: string;
  label?: string;
  className?: string;
  disabled?: boolean;
  onChange?: (value: T | null) => void;
}
export function combobox<T = string>(opts?: PickerOptions<T>): HTMLDivElement & { value: T | null; disabled: boolean };
export function combochip<T = string>(opts?: Omit<PickerOptions<T>, "value" | "onChange"> & { value?: T[]; onChange?: (value: T[]) => void }): HTMLDivElement & { value: T[]; disabled: boolean };

export interface FilterGroup {
  id: string;
  label: string;
  icon?: string;
  options: (string | { label: string; value: string; color?: string })[];
  collapse?: number;
}
export function filter(opts?: { groups?: FilterGroup[]; value?: Record<string, string[]>; onChange?: (value: Record<string, string[]>) => void; onDone?: (value: Record<string, string[]>) => void; className?: string }): HTMLDivElement & { value: Record<string, string[]> };

export interface DrawerHandle {
  el: HTMLDivElement;
  close(): void;
  setSide(side: "left" | "right" | "top" | "bottom"): void;
}
export function drawer(opts?: { title?: string; body?: Child; foot?: Child; side?: "left" | "right" | "top" | "bottom"; width?: string; height?: string; resize?: boolean | { min?: number; max?: number }; onresize?: (rem: number, side: string) => void; focusInput?: boolean; chrome?: OverlayChrome }): DrawerHandle;

export interface TableColumn<R = Record<string, unknown>> {
  key: string;
  label: string;
  num?: boolean;
  format?: (value: unknown, row: R) => string | Node;
}
export function table<R extends object = Record<string, unknown>>(columns: TableColumn<R>[], rows: R[], opts?: { variants?: string; sortable?: boolean; onRow?: (row: R, tr: HTMLTableRowElement) => void }): HTMLDivElement;
export function pagination(opts?: { pages?: number; page?: number; onChange?: (page: number) => void }): HTMLElement & { value: number };
export function rating(opts?: { name?: string; max?: number; value?: number; size?: "" | "sm" | "lg"; label?: string; onChange?: (value: number) => void }): HTMLDivElement & { value: number };
export function avatar(opts?: { name?: string; src?: string; size?: "" | "sm" | "lg" | "xl"; presence?: "" | "online" | "busy" | "away" | "offline"; square?: boolean }): HTMLSpanElement;
export function bubble(opts?: { text?: string; me?: boolean; tip?: "" | "top" | "bottom" | "left" | "right"; at?: string | number; end?: boolean; typing?: boolean | number; delay?: number }): HTMLDivElement & { say(text: string): void; cancel(): void };
export interface BounceOptions {
  scale?: number;
  over?: number;
  press?: number;
  release?: number;
  eager?: boolean;
  to?: (matched: Element) => Element | null;
}
export const bounce: {
  attach(root: EventTarget & { contains(node: Node | null): boolean }, selector: string, opts?: BounceOptions): () => void;
  play(el: Element | null, opts?: Omit<BounceOptions, "to">): void;
};

// ---------- Widgets ----------
export type DateDisabledRule = string | [string | null, string | null] | ((iso: string) => boolean);
export interface CalendarOptions {
  value?: string | [string, string] | null;
  range?: boolean;
  min?: string;
  max?: string;
  disabled?: DateDisabledRule | DateDisabledRule[];
  firstDay?: number;
  locale?: string;
  className?: string;
  onChange?: (value: string | [string, string | null] | null) => void;
}
export function calendar(opts?: CalendarOptions): HTMLDivElement & { value: string | [string, string | null] | null };
export function datepicker(opts?: Omit<CalendarOptions, "range" | "value" | "disabled" | "onChange"> & { disabled?: boolean | DateDisabledRule | DateDisabledRule[]; value?: string | null; placeholder?: string; label?: string; onChange?: (value: string | null) => void }): HTMLDivElement & { value: string | null; disabled: boolean };
export function daterange(opts?: Omit<CalendarOptions, "range" | "value" | "disabled" | "onChange"> & { disabled?: boolean | DateDisabledRule | DateDisabledRule[]; value?: [string, string] | null; placeholder?: string; label?: string; onChange?: (value: [string, string] | null) => void }): HTMLDivElement & { value: [string, string] | null; disabled: boolean };

/** Head and foot look of an overlay (dialog, drawer, popover, menu, folderpicker, remoteconnect). head: false leaves the head out; line (under the head) defaults to true, footLine (over the button strip) to false; colours are any CSS colour. The same look for every overlay: set --k-head-line / --k-head-bg / --k-head-ink / --k-foot-line / --k-foot-bg / --k-foot-ink on :root. */
export interface OverlayChrome {
  head?: boolean;
  line?: boolean;
  headBg?: string;
  headInk?: string;
  footLine?: boolean;
  footBg?: string;
  footInk?: string;
}
export interface WinHandle {
  el: HTMLDivElement;
  body: HTMLDivElement;
  close(): void;
  toggleMax(): void;
}
export function win(opts?: { title?: string; body?: Child; modal?: boolean; flush?: boolean; onClose?: () => void; focusInput?: boolean }): WinHandle;
export function settingsRow(title: string, desc?: string | null, control?: Child): HTMLDivElement;
export function settingsGroup(title: string, ...rows: Child[]): HTMLElement;
export interface SettingsSection {
  id: string;
  label: string;
  group?: string;
  title?: string;
  desc?: string;
  render?: () => Child;
  destroy?: () => void;
}
export function settings(opts?: { title?: string; sections?: SettingsSection[]; user?: { name: string; email?: string; src?: string; section?: string }; active?: string; onUser?: (e: MouseEvent) => void; modal?: boolean; onClose?: () => void; focusInput?: boolean }): WinHandle & { show(id: string): void };

export interface VTableColumn<R = Record<string, unknown>> {
  key: string;
  label: string;
  num?: boolean;
  width?: number | string;
  editable?: boolean;
  fixed?: boolean;
  format?: (value: unknown, row: R) => string | Node;
  render?: (row: R) => string | Node;
  head?: () => string | Node;
}
export interface VTableElement<R = Record<string, unknown>> extends HTMLDivElement {
  rows: R[];
  value?: R[];
  setRows(rows: R[]): void;
  scrollToIndex(i: number): void;
  columnWidths(): number[];
  selected?(): R[];
  clearSelection?(): void;
  expand?(key: unknown): void;
  collapse?(key: unknown): void;
  setPinned(rows: { top?: R[]; bottom?: R[] }): void;
  destroy(): void;
}
export function vtable<R extends object = Record<string, unknown>>(columns: VTableColumn<R>[], rows: R[], opts?: { sortable?: boolean; resize?: boolean; pin?: number; select?: "single" | "multi"; checkbox?: boolean; rowKey?: (row: R) => unknown; onRow?: (row: R, el: HTMLElement | null) => void; onSelect?: (rows: R[]) => void; onEdit?: (row: R, key: string, value: unknown, old: unknown) => boolean | void; overscan?: number; children?: (row: R) => R[] | undefined; expanded?: unknown[]; pinTop?: R[]; pinBottom?: R[] }): VTableElement<R>;

export interface TabbarItem {
  id: string;
  label: string;
  icon?: string;
  tip?: string;
  pinned?: boolean;
  closable?: boolean;
  dirty?: boolean;
  badge?: string | number | null;
}
export interface TabbarMove {
  id: string;
  bar?: string;
  from?: string;
  index: number;
  order: string[];
}
export interface TabbarHandle {
  el: HTMLElement;
  readonly name?: string;
  readonly vertical: boolean;
  set(items: TabbarItem[], active?: string | null): void;
  setVertical(vertical: boolean): void;
  scrollToActive(): void;
  overflowing(): boolean;
  active(): string | null;
  items(): TabbarItem[];
  focus(id?: string): void;
  move(info: TabbarMove): void;
  destroy(): void;
}
export function tabbar(host: HTMLElement, opts?: { vertical?: boolean; group?: string; name?: string; compact?: boolean; onSelect?: (id: string) => void; onClose?: (id: string) => void; onContext?: (e: MouseEvent, id: string) => void; onMove?: (info: TabbarMove) => void; onOverflow?: (overflowing: boolean) => void; decorate?: (tab: HTMLElement, item: TabbarItem) => void }): TabbarHandle;
export function sidebar(root: Element, collapsed?: boolean): boolean;
export interface ShellHandle {
  /** The shell's size class from its own width: "compact" (< 37.5rem), "medium" (< 52.5rem), "expanded" (< 75rem) or "large". */
  readonly size: "compact" | "medium" | "expanded" | "large";
  /** Pin the nav form ("auto" follows the width again) and return the form now in force; omit the argument to only read it. */
  nav(mode?: "auto" | "drawer" | "rail" | "full"): "drawer" | "rail" | "full";
}
/** Responsive nav for a .k-shell[data-nav]: its first-level .k-sidebar is a drawer, a rail or full by the shell's width. */
export function shell(root: Element): ShellHandle;
/** Fold (true) or unfold (false) the side of a .k-split; omit to toggle. Returns the folded state. */
export function split(root: Element, collapsed?: boolean): boolean;
/** Put back the width and fold saved under the .k-split's data-k-split-key. */
export function splitRestore(root: Element): void;
/** Show one pane of a stacked .k-split ("list" = first, "detail" = second): sets data-pane, moves focus into it, fires "k-split-pane" { pane }. */
export function splitShow(root: Element, pane: "list" | "detail"): "list" | "detail";
/** A pane in a tiles layout. */
export interface TileLeaf { id: string }
/** Panes side by side (dir "row") or stacked ("col"); sizes are fractions that sum to 1 (omit for equal). */
export interface TileNode { dir: "row" | "col"; sizes?: number[]; children: TileLayout[] }
export type TileLayout = TileLeaf | TileNode;
export interface TilesOptions {
  /** The starting layout. Default: one pane, { id: "main" }. */
  layout?: TileLayout;
  /** Least size of a pane in rem when resizing with a grip. Default 6. */
  minSize?: number;
  /** Called with the layout after split, close or a grip resize. */
  onChange?: (layout: TileLayout) => void;
}
export interface Tiles {
  /** Split pane `id` and put the new pane `newId` right of or below it. False when refused (unknown id, duplicate newId). */
  split(id: string, side: "right" | "down", newId: string): boolean;
  /** Remove pane `id`; its siblings fill the gap. False when refused (unknown id, the only pane). */
  close(id: string): boolean;
  /** Replace the layout. Throws on an invalid tree. Fires nothing. */
  setLayout(layout: TileLayout): void;
  /** A JSON-serialisable copy of the layout. */
  layout(): TileLayout;
  /** The empty host element of pane `id`, or null. */
  pane(id: string): Element | null;
  destroy(): void;
}
/** Turn `el` into a tiling layout of panes with draggable grips. Fires a bubbling "change" on `el`, detail = layout. */
export function tiles(el: Element, opts?: TilesOptions): Tiles;

export interface TreeNode {
  id: string;
  label: string;
  icon?: string;
  children?: TreeNode[];
  lazy?: boolean;
  /** a group heading row: never selected, picked or dragged; arrows skip it */
  header?: boolean;
}
export interface TreeElement extends HTMLDivElement {
  value: string | null;
  setNodes(nodes: TreeNode[]): void;
  select(id: string, reveal?: boolean): void;
  expand(id: string): Promise<void> | false;
  collapse(id: string): Promise<void> | false;
  picked(): string[];
  pick(ids: string[]): void;
  setTiles(on: boolean): void;
  reveal(id: string): boolean;
  setActive(id: string): boolean;
  expanded(): string[];
  setExpanded(ids: string[]): void;
  destroy(): void;
}
export function tree(nodes: TreeNode[], opts?: { selected?: string | null; expanded?: string[]; load?: (node: TreeNode) => Promise<TreeNode[]>; onSelect?: (node: TreeNode, rowEl: Element | null) => void; onError?: (err: unknown, node: TreeNode) => void; actions?: (node: TreeNode) => Element[]; toggleOnClick?: boolean; icons?: boolean | "emoji"; reveal?: boolean; row?: HTMLTemplateElement; overscan?: number; label?: string; multi?: boolean; onPick?: (ids: string[]) => void; onActive?: (node: TreeNode) => void; wrap?: boolean; tiles?: boolean; decorate?: (rowEl: HTMLElement, node: TreeNode) => void; drag?: { canDrop?: (ids: string[], target: TreeNode | null) => boolean; onDrop?: (ids: string[], target: TreeNode | null) => void } }): TreeElement;
export type FileKind = "txt" | "md" | "code" | "csv" | "docx" | "pdf" | "epub" | "image" | "video" | "audio" | "zip" | "other";
export const FILE_GLYPHS: Readonly<Record<FileKind, string>>;
export function fileGlyphKind(name: string): FileKind;
export function kindGlyph(kind: string): string;
export function fileGlyph(name: string): string;
export function folderGlyph(empty?: boolean): string;
export function hasFiles(node: TreeNode): boolean;

export interface DecisionNode {
  label?: string;
  text?: string;
  children?: DecisionNode[];
  [key: string]: unknown;
}
export interface DecisionField { key: string; label: string; hint?: string; grow?: number }
export function decisiontree(nodes?: DecisionNode[], opts?: { whenLabel?: string; thenLabel?: string; fields?: DecisionField[]; maxDepth?: number; onChange?: (nodes: DecisionNode[]) => void }): HTMLDivElement & { value: DecisionNode[]; setNodes(nodes: DecisionNode[]): void };

export function folderpicker(opts?: { title?: string; exclude?: string[]; git?: boolean; chrome?: OverlayChrome }): Promise<string | null>;
export function pickFolder(opts?: { title?: string; path?: string }): Promise<string | null>;
export function pickFile(opts?: { title?: string; path?: string }): Promise<string | null>;
export function qrSvg(text: string): string;
export function remoteconnect(opts?: { title?: string; chrome?: OverlayChrome }): Promise<void>;

export interface ChartSpec {
  type?: "line" | "area" | "bar" | "stacked" | "hbar" | "donut" | "pie" | "scatter";
  labels?: string[];
  series?: Record<string, unknown>[];
  height?: number;
  format?: (v: unknown) => string;
  axisFormat?: (v: number) => string;
  yMin?: number | "auto";
  yMax?: number;
  xMin?: number;
  xLabel?: string;
  yLabel?: string;
  table?: boolean;
  legend?: boolean;
  title?: string;
  center?: false | { value: string; label?: string };
}
export function chart(target: string | Element, spec: ChartSpec): { el: Element; update(next: Partial<ChartSpec>): void; destroy(): void };
export function sparkline(data: (number | null | undefined)[], opts?: { slot?: number; width?: number; height?: number; area?: boolean }): SVGSVGElement;
export function skeleton(target: string | Element, opts?: { variant?: "block" | "lines"; width?: number | string; height?: number | string; radius?: number | string; count?: number; lineHeight?: number | string; gap?: number | string; busy?: boolean }): { el: Element; destroy(): void };
export function emptyState(target: string | Element, opts?: { icon?: string; symbol?: string; title?: string; detail?: string; action?: { label: string; icon?: string; variant?: string; onClick?: (e: MouseEvent) => void } }): { el: Element; destroy(): void };
export function odometer(target: string | Element, opts?: { value?: number; columns?: number; ms?: number }): { el: Element; readonly current: number; set(value: number): void; setColumns(columns: number): void; destroy(): void };

export interface PaletteItem {
  id?: string;
  label: string;
  group?: string;
  hint?: string;
  icon?: string;
  run?: (item: PaletteItem) => void;
}
export function palette(opts?: { items?: PaletteItem[] | (() => PaletteItem[]); placeholder?: string; recent?: boolean }): Promise<PaletteItem | null>;

export function dropzone(target: Element, opts?: { accept?: string; max?: number; maxBytes?: number; onChange?: (files: File[]) => void }): { files(): File[]; open(): void; clear(): void; destroy(): void };

export function inspector(opts?: Record<string, unknown>): boolean;

export interface ChatBackend {
  modes(): Promise<{ id: string; label: string; prompt?: string; default?: string; custom?: string }[]>;
  open(mode: string, args: unknown): Promise<{ thread: string; rows?: Record<string, unknown>[]; busy?: boolean }>;
  send(mode: string, args: unknown, text: string): Promise<unknown>;
  stop(thread: string): Promise<unknown>;
  approve(thread: string, request: string, allow: boolean): Promise<unknown>;
  reset(mode: string, args: unknown): Promise<unknown>;
  setPrompt(mode: string, prompt: string): Promise<{ id: string; label: string; prompt?: string; default?: string; custom?: string }[]>;
  subscribe(cb: (ev: Record<string, unknown>) => void): () => void;
}
export const chatBackend: ChatBackend;
export function chatbox(node: Element, opts?: { backend?: ChatBackend; mode?: string; args?: unknown | ((mode: string) => unknown); placeholder?: string; empty?: string; onLink?: (href: string) => void }): { show(next?: { mode?: string; args?: unknown }): Promise<void> | void; destroy(): void };
/** One block of an agent reply, as go/reply Parse returns it. `t` picks which fields matter. */
export interface ReplyBlock { t: "header" | "md" | "table" | "code" | "plan" | "choice" | "chart" | "end"; text?: string; model?: string; repo?: string; skill?: string; task?: string; lang?: string; cols?: string[]; rows?: string[][]; status?: string; options?: { label: string; value?: string; pick?: boolean }[]; steps?: { text: string; status?: string }[]; stale?: boolean; x?: string; y?: string; max?: number; points?: { label: string; x: number; y: number; note?: string; value?: string; pick?: boolean }[] }
/** Draws a parsed agent reply. `key` caches markdown nodes across re-renders; `onChoice` turns choice options, and chart points that carry a value, into buttons. */
/** Draws one chart block; with `onChoice`, a point that has a value is a button that sends it. */
export function replyChart(block: ReplyBlock, onChoice?: (value: string) => void): HTMLDivElement;
export function reply(blocks: ReplyBlock[], opts?: { key?: string; onChoice?: (value: string) => void }): HTMLDivElement;

export function hudFrame(panel: Element): { destroy(): void };

export function meter(target: string | Element, opts?: { value?: number; min?: number; max?: number; warn?: number; danger?: number; low?: number; high?: number; optimum?: number }): "success" | "warn" | "danger" | null;
