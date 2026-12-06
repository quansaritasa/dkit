// kit.js — page side of the kit framework. One import gives everything:
//   import * as kit from "/kit/kit.js";
// backend:  call, on, transportName, setTransport, electronTransport, tauriTransport, wailsTransport, httpTransport
// os:       os ("mac" | "win" | "linux" | "other"); also sets <html data-os>, which scales the root font on macOS
// core:     el, mods, icon, btn, iconBtn, caret, copyBtn, busy, dialog, confirm, theme, markdown, store, fmtDur, fmtNum, statusClass, statusPill
// toast:    toast, toast.config({ position, ms })
// controls: menu, dropdown, contextMenu, popover, combobox, combochip, drawer, table, pagination, rating, avatar (+ delegated ripple/toggle/swap/segmented/tabs/sort/range)
// calendar: calendar (month grid, optional range), datepicker, daterange (select-style trigger + popover calendar); all take min / max / disabled; ISO "YYYY-MM-DD" values
// window:   win (floating window: centered, movable, resizable, maximize, close), settings (nav + pane + user button), settingsGroup, settingsRow
// vtable:   vtable (virtualized table, 100k+ rows)
// sidebar:  sidebar (collapsible left nav: .k-sidebar, [data-k-sidebar-toggle], [data-collapsed] icon rail)
// tree:     tree (nav menu / folder view, keyboard, lazy children)
// charts:   chart, sparkline
// shortcuts: shortcuts.register({ keys: "mod+k", label, group, run, when, allowInInput }) -> unregister, shortcuts.help() (bound to ?)
// palette:  palette({ items: [{ id, label, group, hint, icon, run }] | () => items, placeholder, recent }) (command palette, mod+k reopens the last one)
// dropzone: dropzone(target, { accept, max, maxBytes, onChange }) -> { files, open, clear, destroy } (drag-drop, paste, picker, thumbnail strip)
// remote:   remoteconnect (dialog: QR code, address, copy, rotate token; Go side kit.BindRemote), qrSvg(text)
// inspector: inspector (optional kit/inspector pack; auto-bound to Ctrl/Cmd + Shift + , or Ctrl/Cmd + \ on load)
export * from "./js/os.js";
export * from "./js/core.js";
export * from "./js/toast.js";
export * from "./js/controls.js";
export * from "./js/calendar.js";
export * from "./js/datepicker.js";
export * from "./js/window.js";
export * from "./js/vtable.js";
export * from "./js/sidebar.js";
export * from "./js/tree.js";
export * from "./js/folderpicker.js";
export * from "./js/remoteconnect.js";
export * from "./js/chart.js";
export * from "./js/shortcuts.js";
export * from "./js/palette.js";
export * from "./js/dropzone.js";
export * from "./js/inspector.js";
