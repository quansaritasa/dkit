// kit.js — page side of the kit framework. One import gives everything:
//   import * as kit from "/kit/kit.js";
// backend:  call, on, transportName, setTransport, electronTransport, tauriTransport, wailsTransport, httpTransport
// os:       os ("mac" | "win" | "linux" | "other"); also sets <html data-os>, which scales the root font on macOS
// core:     el, mods, icon, btn, iconBtn, caret, copyBtn, busy, dialog, confirm, theme, markdown, store, fmtDur, fmtNum, statusClass, statusPill
// custom:   custom.set({ accent, bg, panel, text, head, line, bw, depth, radius, scale }), custom.get(), custom.reset(), custom.css() (overrides on top of any skin; css/custom.css)
// text:     text({ search: "Tìm…", … }) (the words the controls show and read out; js/base/text.js lists them)
// toast:    toast, toast.config({ position, ms })
// controls: menu, dropdown, contextMenu, popover, combobox, combochip, filter, drawer, table, pagination, rating, avatar, bubble, bounce (opt-in press spring) (+ delegated ripple/toggle/swap/segmented/tabs/sort/range)
// calendar: calendar (month grid, optional range), datepicker, daterange (select-style trigger + popover calendar); all take min / max / disabled; ISO "YYYY-MM-DD" values
// window:   win (floating window: centered, movable, resizable, maximize, close), settings (search box + nav + pane + user button), settingsGroup, settingsRow
// vtable:   vtable (virtualized table, 100k+ rows)
// tabbar:   tabbar (document tabs: top strip or vertical rail, pinned tabs, keys, drag between bars of a group)
// sidebar:  sidebar (collapsible left nav: .k-sidebar, [data-k-sidebar-toggle], [data-collapsed] icon rail)
// shell:    shell(root) -> { size, nav(mode) } (.k-shell[data-nav=auto/drawer/rail/full]: the sidebar is a drawer on compact, a rail on medium, full above; size from the shell width)
// split:    split(root, collapsed?), splitRestore(root) (.k-split two panes: optional .k-split-grip drag/fold, data-side="end", data-rail, [data-k-split-toggle], data-k-split-key saves width + fold)
// split-pane: splitShow(root, "list"|"detail") (a stacked .k-split shows one pane via data-pane; with data-side="end" the end pane is a sheet; [data-k-split-pane] buttons)
// tiles:    tiles(el, { layout, minSize, onChange }) -> { split, close, setLayout, layout, pane, destroy } (tiling panes from nested row/col splits, draggable grips; layout is JSON)
// tree:     tree (nav menu / folder view, keyboard, lazy children; icons: "emoji" for Qview-style file glyphs)
// fileglyph: fileGlyph(name), kindGlyph(kind), folderGlyph(empty), fileGlyphKind(name), FILE_GLYPHS, hasFiles(node)
// decisiontree: decisiontree(nodes, { whenLabel, thenLabel, maxDepth, onChange }) (editable if-this-then-that tree; .value, .setNodes())
// charts:   chart, sparkline
// shortcuts: shortcuts.register({ keys: "mod+k", label, group, run, when, allowInInput }) -> unregister, shortcuts.help() (bound to ?)
// palette:  palette({ items: [{ id, label, group, hint, icon, run }] | () => items, placeholder, recent }) (command palette, mod+k reopens the last one)
// dropzone: dropzone(target, { accept, max, maxBytes, onChange }) -> { files, open, clear, destroy } (drag-drop, paste, picker, thumbnail strip)
// chat:     chatbox (embeddable AI chat: streaming reply, tool lines, approvals, system prompt editor; Go side kit.BindChat)
// reply:    reply(blocks, { key, onChoice }) (agent reply drawn from typed blocks: header, md, table, code, plan, choice, end; Go side go/reply Parse)
// remote:   remoteconnect (dialog: QR code, address, copy, rotate token; Go side kit.BindRemote), qrSvg(text)
// hud:      hudFrame(panel) (draws the edge and corner dots of a .k-hud-panel; returns { destroy }; CSS: k-hud-panel / -tag / -lead / -link, recolour with --k-hud-c)
// odometer: odometer(target, { value, columns (1-20), ms }) -> { el, current, set(n), setColumns(n), destroy } (rolling number: digit columns spring up or down with the trend, snap under reduced motion; CSS k-odo, --k-odo-font / -size / -ink)
// skeleton: skeleton(target, { variant: "block"|"lines", width, height, radius, count, lineHeight, gap, busy }) -> { el, destroy } (loading placeholder: aria-hidden, sets aria-busy on the target; CSS k-skeleton, k-skeleton-lines; shimmer stops under reduced motion)
// emptystate: emptyState(target, { icon | symbol, title, detail, action: { label, icon, variant, onClick } }) -> { el, destroy } (centred empty block; CSS k-empty-state, --k-empty-ink / -symbol / -detail-w)
// inspector: inspector (optional kit/inspector pack; auto-bound to Ctrl/Cmd + Shift + , or Ctrl/Cmd + \ on load)
export * from "./js/base/os.js";
export * from "./js/base/transport.js";
export { el, mods, icon, iconNames, btn, iconBtn, caret, busy } from "./js/base/dom.js";
export { text } from "./js/base/text.js";
export * from "./js/base/format.js";
export * from "./js/base/store.js";
export * from "./js/services/theme.js";
export * from "./js/services/custom.js";
export * from "./js/services/dialog.js";
export { windowize } from "./js/services/dialogwin.js";
export * from "./js/services/clipboard.js";
export * from "./js/services/markdown.js";
export * from "./js/services/toast.js";
export { shortcuts } from "./js/services/shortcuts.js";
import "./js/services/tooltip.js";
export { menu, dropdown, contextMenu } from "./js/controls/menu/index.js";
export * from "./js/controls/popover.js";
export * from "./js/controls/menu/picker.js";
import "./js/controls/menu/select.js";
export * from "./js/controls/filter.js";
// meter: meter(el, { value, min, max, warn, danger | low, high, optimum }) -> level (sets --k-pct, switches k-meter-success|warn|danger; data-k-* attrs work too)
export * from "./js/controls/meter.js";
export * from "./js/controls/drawer.js";
export { table } from "./js/controls/table.js";
export * from "./js/controls/pagination.js";
export * from "./js/controls/rating.js";
export * from "./js/controls/avatar.js";
export * from "./js/controls/bubble.js";
export * from "./js/controls/bounce.js";
import "./js/controls/delegated/index.js";
export * from "./js/widgets/date/calendar.js";
export * from "./js/widgets/date/datepicker.js";
export * from "./js/widgets/window.js";
export * from "./js/widgets/vtable/index.js";
export { sidebar } from "./js/widgets/sidebar.js"; // openDrawer stays internal (shell.js)
export * from "./js/widgets/shell.js";
export * from "./js/widgets/split/split.js";
export * from "./js/widgets/split/pane.js";
export * from "./js/widgets/tabbar/index.js";
export { tiles } from "./js/widgets/tiles/index.js";
export * from "./js/widgets/tree/index.js";
export * from "./js/widgets/tree/fileglyph.js";
export * from "./js/widgets/decisiontree.js";
export * from "./js/widgets/dialogs/folderpicker.js";
export * from "./js/widgets/dialogs/pickpath.js";
export * from "./js/widgets/dialogs/remoteconnect.js";
export * from "./js/widgets/chart/index.js";
export * from "./js/widgets/dialogs/palette.js";
export * from "./js/widgets/dropzone.js";
export * from "./js/widgets/inspector.js";
export * from "./js/widgets/chatbox/index.js";
export * from "./reply/reply.js";
export * from "./js/widgets/hud.js";
export * from "./js/widgets/odometer.js";
export * from "./js/widgets/skeleton.js";
export * from "./js/widgets/emptystate.js";
