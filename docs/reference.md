# dkit

A UI kit for web and desktop apps, with a host for each runtime: themes, controls, layouts, effects and SVG charts in plain CSS/JS. The same page runs in any browser (static, served by Go, or wasm) and on **Wails (Go)**, **Electron** or **Tauri (Rust)**.

```
page (web/: kit.css + kit.js)  ── kit.call("method", args) / kit.on("event", fn) ──┐
                                                                                    │ one contract:
  Go     go/kit       router + HTTP/SSE dev server ─┐                               │ call(method, argsJSON) -> resultJSON | error
         go/kitwails  Wails v3 window, tray        ─┤                               │ emit(event, data)
  Node   hosts/electron  Router over IPC + app://  ─┤ <──────────────────────────────┘
  Rust   hosts/tauri     Router + dkit_call command ┘
```

kit.js finds its backend by itself, in this order:
1. `kit.setTransport()` if the app set one
2. Electron preload (`window.dkit`)
3. Tauri (`window.__TAURI__`)
4. the Go host's `/kit/transport.js` (Wails or the HTTP dev server)
5. `wasm`: `/kit/wasm/host.js`, the Go routes compiled to WebAssembly for static hosting such as GitHub Pages (`packages/wasm-host/`)

Pages never change between hosts.

## Layout

```mermaid
flowchart TB
  APP(["App page<br/>index.html + app.js"])

  subgraph WEB["web/ — UI kit, plain CSS/JS (npm @quansaritasa/dkit)"]
    direction LR
    CSS["kit.css<br/>tokens · base · layout · fx · controls · display<br/>dtree · lists · nav · filter · overlay · calendar<br/>window · chart · color · md · chatbox · hud · skin-geo* · skin-soft* · skin-dense* · skin-ink* · skin-wire* · skin-terra* · skin-arcade* · skin-league* · skin-pixel*"]
    JS["kit.js<br/>base ← services ← controls ← widgets"]
    MD["md/<br/>optional markdown pack"]
    INS["inspector/<br/>optional ui-inspector pack"]
    CLR["color/<br/>optional color-picker pack"]
  end

  T{"kit.call / kit.on<br/>transport detect"}

  subgraph HOSTS["Hosts — one contract: call(method, argsJSON) → resultJSON or error · emit(event, data)"]
    direction LR
    subgraph GO["Go module github.com/quansaritasa/dkit"]
      direction TB
      EMB["web/web.go<br/>go:embed"]
      KIT["go/kit<br/>Router · Hub · HTTP/SSE dev server"]
      KW["go/kitwails<br/>Wails v3 window · tray · Bridge"]
      EMB --> KIT --> KW
    end
    EL["hosts/electron<br/>Router over IPC · preload.cjs · app://"]
    TA["hosts/tauri<br/>crate dkit-tauri · dkit_call"]
    CU["custom<br/>kit.setTransport()"]
  end

  APP --> WEB --> T
  T -- "1 · setTransport" --> CU
  T -- "2 · window.dkit" --> EL
  T -- "3 · window.__TAURI__" --> TA
  T -- "4 · /kit/transport.js" --> KIT
  WEB -. "embedded" .-> EMB

  subgraph TPL["templates/ — copy to start"]
    direction LR
    TW["wails/<br/>starter + gallery.html"]
    TE["electron/<br/>starter"]
    TT["tauri/<br/>starter"]
    TV["vite-react/<br/>starter"]
  end
  TW -. uses .-> KW
  TE -. uses .-> EL
  TT -. uses .-> TA
```

| Path | Package | Needs | What |
|---|---|---|---|
| `web/` | npm `@quansaritasa/dkit`; Go `github.com/quansaritasa/dkit/web` | nothing | The UI kit: `kit.css` + `css/*`, `kit.js` + `js/*` |
| `web/js/` | — | — | Layers, imports point down only (`tests/base/layers_test.py`): `base/` (transport, dom, format, store) ← `services/` (toast, dialog, theme, shortcuts) ← `controls/` (menu, picker, table…) ← `widgets/` (calendar, vtable, tree, chart…). `kit.js` is the only public entry |
| `web/md/` | Go `…/dkit/web/md`; npm `@quansaritasa/dkit/md/*` | — | Optional markdown pack (md-editor + marked + highlight.js + DOMPurify, ~650 KB) |
| `web/qr/` | Go `…/dkit/web` (embedded); npm `@quansaritasa/dkit/qr/*` | — | Vendored qrcode-generator 2.0.4 (MIT, ~50 KB) used by `kit.remoteconnect`; fix upstream, never edit here |
| `web/color/` | Go `…/dkit/web/color`; npm `@quansaritasa/dkit/color/*` | — | Optional color-picker pack (~73 KB) |
| `web/spec/` | Go embed `…/dkit/web`; npm `@quansaritasa/dkit/spec/*` | — | One contract per control (parts, options, states, events, keys, tokens, examples); format in `control-spec.md` |
| `web/inspector/` | Go `…/dkit/web/inspector`; npm `@quansaritasa/dkit/inspector/*` | — | Optional ui-inspector pack (~390 KB); `kit.js` binds Ctrl/Cmd + Shift + `,` or Ctrl/Cmd + `\` when its script is loaded |
| `go/kit/` | Go `github.com/quansaritasa/dkit/go/kit` | Go 1.24, stdlib | Router, events, asset overlay, browser dev server |
| `go/filelist/` | Go `github.com/quansaritasa/dkit/go/filelist` | Go 1.24, stdlib | File browser arranging, no I/O: `Kind`/`TypeKey` of a name, 8 sort modes (`name`, `mtime`, `btime`, `size` × asc/desc, natural name order), the Types filter (`TypeOK`, `ToggleType`, `IsolateType`, `ToggleAll`) and `Arrange(entries, Opts{Group, Sort, Types}, nameMatch, contentHits)` grouping by folder, date, type or flat. Type keys match `kit.js` `FILE_GLYPHS` |
| `go/kitwails/` | Go module `github.com/quansaritasa/dkit/go/kitwails` | Go 1.26, Wails v3.0.0 | `kitwails.Run(app, opts)`: window, tray, bound `Bridge`, events |
| `hosts/electron/` | npm `@quansaritasa/dkit-electron` | Electron | `Router`, `attach(router, ipcMain)`, `emitter(webContents)`, `serve()` for `app://`, `preload.cjs` |
| `hosts/tauri/` | crate `dkit-tauri` | Tauri 2 (feature `tauri`) | `Router` (`handle`, `bind`), `dkit_call` command |
| `templates/wails/` | — | — | Go/Wails starter; `web/gallery.html` shows every control, state, effect and chart |
| `templates/electron/` | — | — | Electron starter, same page as the Wails one |
| `templates/tauri/` | — | — | Tauri 2 starter (`dkit-tauri`), same routes |
| `templates/vite-react/` | — | — | Vite + React page on dkit. Runs in a browser tab on a mock backend; point it at an Electron or Tauri host for real routes |

The repo root is the Go module (`go.mod`), because `go:embed` can't reach parent folders: `web/web.go` embeds the kit for Go hosts. Electron and Tauri ignore the `.go` files. `go/kitwails` is its own module, so Go apps that skip Wails don't need Go 1.26.

## Start an app

**Wails / Go**
1. Copy `templates/wails/`, rename `example.com/myapp`, and delete the in-repo `replace` lines.
2. Run:
   ```sh
   export GOPRIVATE=github.com/quansaritasa/*
   go get github.com/quansaritasa/dkit@latest
   cd desktop && go get github.com/quansaritasa/dkit/go/kitwails@latest && go mod tidy
   go run ./cmd/web     # browser dev loop;   cd desktop && go run .   # desktop
   ```

**Electron**
1. Copy `templates/electron/`, then `npm i @quansaritasa/dkit @quansaritasa/dkit-electron electron`.
2. Switch the three in-repo paths in `main.cjs` to the package paths shown in its comments.
3. `npm start`.
4. Routes: `new Router().handle("items/add", async ({ text }) => …)`. Throw `Error("message")` to show a message on the page.

**Vite + React**
1. Copy `templates/vite-react/`, change the `file:../../web` dependency to `@quansaritasa/dkit`, then `npm i && npm run dev`.
2. CSS classes work as `className`. Builders (`kit.combobox()`, `kit.theme.button()`) mount through `useKit()`. Custom events such as the `change` on `.k-tabs` need `addEventListener`: React's `onChange` does not see them.
3. Drop `src/transport.js` to use a real host: Electron and Tauri set the transport themselves.

**Tauri**
1. Copy `templates/tauri/`, or add the crate with `dkit-tauri = { version = "0.8", features = ["tauri"] }` and register it:
   ```rust
   let mut router = dkit_tauri::Router::new();
   router.bind("items/add", |a: AddArgs| -> Result<Vec<Item>, String> { … });
   tauri::Builder::default().manage(router).invoke_handler(tauri::generate_handler![dkit_tauri::dkit_call])
   ```
2. In `tauri.conf.json`, set `"app": { "withGlobalTauri": true }`.
3. Copy `web/` into your frontend output as `kit/` (e.g. `dist/kit/`), so `/kit/kit.js` resolves.
4. Events: `app.emit("items:changed", n)` (`tauri::Emitter`) reaches `kit.on("items:changed", fn)`.

**Vendoring**
- Go: `go mod vendor` copies `web/**` too, because it's embedded.
- npm: install the package, or copy `web/` into the app.
- Any host: `git subtree add --prefix third_party/dkit <repo> main`.
- To work on dkit and an app together: `go work init . /path/to/dkit` (don't commit `go.work`).

## Go host API (`go/kit`, `go/kitwails`)

```go
app := kit.App{Name: "myapp", Title: "My App", Web: files} // files: fs.FS with index.html at the root
app.Mount = map[string]fs.FS{"md": md.Files, "inspector": inspector.Files} // optional packs, served under /kit/<name>/
app.Defaults()                                             // Width 1280, Height 820, Router, Events

kit.Bind(app.Router, "items/add", func(ctx context.Context, in struct{ Text string }) (any, error) {
    if in.Text == "" { return nil, kit.Errorf("text is empty") } // message shown to the user
    app.Events.Emit("items:changed", 1)                         // page: kit.on("items:changed", fn)
    return items, nil                                           // any JSON-encodable value
})
app.Router.Handle("raw", func(ctx context.Context, args json.RawMessage) (any, error) { … })

kit.Serve(ctx, app, "127.0.0.1:8790", "", os.Stdout) // browser dev server; token is printed in the URL #fragment
kitwails.Run(app, kitwails.Options{Tray: true})    // desktop
```

- Errors: `kit.Errorf` messages reach the page as `Error(message)` (HTTP 400); unexpected internal errors are logged server-side and returned as generic `"internal error"` (HTTP 500).
- Dev server: `POST /kit/call {method, args}` and `GET /kit/events` (SSE) both accept `Authorization: Bearer <token>` (with `?token=` fallback on SSE) and enforce same-origin checks when `Origin` is present. `HTTPHandler` panics if given an empty token. It binds to localhost by default.
- Phone access: serve with `kit.Serve` on a Tailscale or loopback address only, and bind `kit.BindRemote` so the page can show the address and a QR code (`kit.remoteconnect`). [dremote](https://github.com/quansaritasa/dremote) picks the address, keeps the token and refuses public binds. The page runs commands as the user, so never expose it publicly.
- Desktop: one Wails service, `kitwails.Bridge.Call(ctx, method, argsJSON) (resultJSON, error)`. JSON is encoded by `encoding/json` on both transports, so result shapes are identical.
- Electron and Tauri hosts mirror the router: a method name maps to a handler taking JSON args; an error's message goes to the page.
- `/kit/transport.js` is generated by Go: `mode` (`http` | `wails`) and `bridge` (the Wails method name, derived from the `Bridge` type by reflection). Forks and vendored copies under another module path keep working.

### Optional packs

All are off until mounted. Apps that skip them pay nothing.

| Pack | Mount | Page |
|---|---|---|
| `md` | `"md": md.Files` | Load the CSS and scripts listed in `web/md/md.go`, then `kit.markdown(key, text, props)` renders markdown. `props.frontmatter: "block"` shows a leading `---` block as a yaml code block instead of md-editor's rule-and-heading reading. |
| `inspector` | `"inspector": inspector.Files` | `<script src="/kit/inspector/ui-inspector.js"></script>` **before** the kit module. `kit.js` then binds **Ctrl/Cmd + Shift + `,` or Ctrl/Cmd + `\`** to toggle the inspector: hover a control, click to pin it, copy its selector or styles for an AI prompt. |
| `color` | `"color": color.Files` | `<link rel="stylesheet" href="/kit/color/color-picker.css">`, then `import ColorPicker from "/kit/color/color-picker.js"` and `new ColorPicker({ triggers: "#host", onChange })`. |

Rebind the inspector key with `kit.inspector({ shortcut: "Mod+Shift+I" })`; `shortcut: null` leaves it unbound. Other options (`tree`, `selectors`, `ignore`, `onCopy`, `onToggle`) are in the upstream ui-inspector README. Non-Go hosts serve `web/inspector/` under `/kit/inspector/` themselves (npm: `@quansaritasa/dkit/inspector/ui-inspector.js`).

The color picker's options and API are in the upstream color-picker README. Non-Go hosts serve `web/color/` under `/kit/color/` themselves (npm: `@quansaritasa/dkit/color/color-picker.js`).

## Page API (`/kit/kit.js`, ES module)

```js
import * as kit from "/kit/kit.js";
await kit.call("items/add", { text });                 // Go route; throws Error(message) on failure
const stop = kit.on("items:changed", (data) => …);     // Go events; stop() really stops delivery

// DOM
kit.el("div", { className: "k-card", attrs: { "data-x": 1 } }, child, …);
kit.btn("primary sm round", "play", "Run");            // modifiers are prefixed for you: k-btn-primary k-btn-sm k-btn-round
kit.iconBtn("flat", "trash", "Delete");                // square icon button + aria-label + tooltip
kit.mods("k-badge", "soft success");                   // "k-badge k-badge-soft k-badge-success"
kit.icon("search"); kit.iconNames;                      // ~80 stroke icons
<span class="k-icon k-icon-glyph">📕</span>                // fixed-width, centred box for an emoji or text icon: a column of mixed glyphs (🆆 ⌨ 📝) lines up and names start at one x. kit.tree uses it
btn.querySelector("[data-icon]").prepend(kit.icon("caret")); // markup-first button: <button class="k-btn"><span>Label</span><span data-icon></span></button>; the slot is centred for you, fill it yourself
kit.copyBtn("Copy ID", text); kit.busy(button, promise);

// Overlays
kit.toast("Saved", "success" | "warn" | "danger" | "info", 5000);  // 3rd arg: ms, default 3500; 0 = stay until clicked
kit.toast.config({ position: "top-center", ms: 6000, max: 3 });  // defaults: top|bottom-left|center|right, bottom-right; max 5 visible (oldest dropped); a toast pauses its timer while hovered or focused
await kit.confirm("Delete?", { ok: "Delete", danger: true });
await kit.dialog({ title, body, buttons: [{ label, value, variants }], size: "sm"|"lg", movable: false, resizable: false, focusInput, chrome });  // popups focus nothing on open; focusInput: true focuses the first text field (same on popover, drawer, win). A click on the dimmed background closes a dialog (resolves null), like Esc. Enter presses the last (primary) button unless focus is on a button, link, textarea, select or editable text. A title (or movable) adds the kit.win head: title, Maximize/Restore, Close (resolves null), a line across the full width. resizable adds a corner grip (k-dialog-grip) that sizes it
kit.windowize(box, head, { resize });  // a page's own dialog markup (a <dialog>, or a box centred in an overlay) becomes movable by head and, with resize, sizable from the corner; returns head
await kit.menu(anchorOrPoint, items, { search, align, title, chrome });  // title: string | Node, read-only header on top. items: { label, value, icon, hint, danger, disabled, checked } | { sep } | { title } (group name, coloured by --k-menu-title-ink)
kit.dropdown(button, items, onSelect); kit.contextMenu(el, items, onSelect, { title: string | Node | (event) => string | Node });
kit.popover(anchor, content, { title, foot, chrome }); kit.drawer({ title, body, foot, side: "left" | "right" | "top" | "bottom", width, height, resize, onresize, chrome });  // kit.win head on top (Maximize fills the screen, Close); body scrolls in .k-drawer-body
// chrome (every overlay: dialog, confirm, drawer, popover, menu, folderpicker, remoteconnect): { head: false drops the head, line: false drops the line under it, headBg, headInk, footLine: true draws a line over the button strip, footBg, footInk }. Colours are any CSS colour. One look for all overlays: set --k-head-line / -bg / -ink and --k-foot-line / -bg / -ink on :root or in a skin. popover title adds the head (Close); drawer and popover foot fills the strip.
kit.shortcuts.register({ keys: "mod+k", label, group, run, when, allowInInput });  // returns unregister; "mod" = Cmd on macOS, Ctrl elsewhere; chords like "g t"; skipped while typing unless allowInInput
kit.shortcuts.help();                                  // k-dialog.k-shortcuts listing shortcuts by group; bound to ? by default
await kit.palette({ items: [{ id, label, group, hint, icon, run }] | () => items, placeholder, recent: true }); // command palette: k-dialog.k-palette, fuzzy match on label and group, arrows/Enter/Esc, recent ids kept in kit.store; resolves the chosen item or null; mod+k reopens the last palette
const dz = kit.dropzone(target, { accept: "image/*", max: 8, maxBytes: 10e6, onChange(files) {} }); // attach files to a composer: drag-drop onto target (k-dropzone-over), paste, dz.open() picker; thumbnail strip .k-dropzone (-thumb, -remove); dz.files() -> File[], dz.clear(), dz.destroy(); rejects wrong type/size with kit.toast
kit.split(root, collapsed?); kit.splitRestore(root);  // .k-split > side + main: side is --k-side wide (data-side="end" = on the right). Optional .k-split-grip child (role=separator, tabindex=0): drag resizes (data-min 10rem / data-max; main keeps --k-split-main 10rem), drag below 70% of min or dblclick / Enter folds, ←/→ nudge 1rem (mirrored in RTL), Home/End = min/max. Under 52.5rem of container width (.k-shell or .k-split-box parent) the split stacks to one column. [data-collapsed] = folded to --k-side-rail (0, side hidden; data-rail = 3.5rem rail stays shown). [data-k-split-toggle] (value = split id when outside it) folds. data-k-split-key="name" saves width + fold in localStorage, restored on load or by splitRestore. Fires bubbling "k-split" { width, collapsed }
kit.splitShow(root, "list"|"detail");  // stacked .k-split (under 52.5rem): data-pane shows one pane, list = first, detail = second (no data-pane = both stack as before). Moves focus into the shown pane; fires bubbling "k-split-pane" { pane }. [data-k-split-pane="list|detail"] buttons do the same (data-k-split-for = split id when outside it). With data-side="end" and data-pane the end pane is a supporting sheet: closed on list, a right drawer on detail (data-sheet="bottom" for a bottom sheet, --k-sheet-w its width), Esc closes it and focus goes back
kit.tiles(el, { layout, minSize, onChange }) -> { split(id, "right"|"down", newId), close(id), setLayout(tree), layout(), pane(id), destroy() };  // tiling panes from nested row/col splits. layout is JSON: leaf { id } or node { dir: "row"|"col", sizes: [fractions summing to 1], children }, default { id: "main" }. Each pane is an empty .k-tiles-pane[data-tile-id] the app fills (pane(id)); panes keep their content across split/close. split/close return false when refused (unknown id, duplicate newId, closing the only pane); setLayout throws on an invalid tree. Grips (role=separator) drag, ←/→ (row) or ↑/↓ (col) nudge 1rem, Home/End jump; minSize rem (default 6) clamps. split/close/grip resize call onChange(layout) and fire bubbling "change" { layout }; setLayout and the first draw fire nothing
kit.shell(root) -> { size, nav(mode) };  // responsive nav of .k-shell[data-nav="auto"|"drawer"|"rail"|"full"]: its first-level .k-sidebar is a drawer on compact (< 37.5rem), an icon rail on medium (< 52.5rem), full above, by the shell's own width; a pinned value fixes one form; [data-k-sidebar-toggle] opens the drawer; .size = "compact"|"medium"|"expanded"|"large"; .nav(mode?) pins and returns the form in force. Navigation uses .k-sidebar, not .k-tabbar-v (that rail is for open documents)
kit.sidebar(root, collapsed?);  // collapsible side nav: .k-sidebar (start side; add .k-sidebar-end to dock it on the far side) + [data-k-sidebar-toggle] (inside it, or anywhere with aria-controls="<sidebar id>"); groups: details.k-sidenav-group > summary.k-sidenav-item + .k-sidenav-sub; .k-sidenav-caption; .k-sidebar-brand / .k-sidebar-account > .k-sidebar-mark or avatar + .k-sidebar-text > strong + small; whole page: .k-shell.k-shell-page > .k-sidebar-flush + column with .k-navbar-flush (see gallery-app.html); [data-collapsed] = icon rail; optional .k-sidebar-grip child = drag to resize (10-30rem; far below 10rem collapses), dblclick / Enter / Space to toggle, ←/→ nudge 1rem toward the page, Home/End = 10/30rem, aria-valuenow = width; data-k-sidebar-key="name" saves width + fold in localStorage, restored on load. Top bar: .k-navbar
kit.settings({ sections: [{ id, label, group, render, destroy }], user: { name, email, section } }); // kit.win({ title, body }), kit.settingsGroup(title, ...rows), kit.settingsRow(title, desc, control)
const bar = kit.tabbar(host, { vertical, group, name, compact, onSelect(id), onClose(id), onContext(e, id), onMove({ id, bar, from, index, order }), onOverflow(on), decorate(tab, item) }); bar.set([{ id, label, icon, tip, pinned, closable, dirty, badge }], activeId);  // document tabs: .k-tabs.k-tabbar strip or .k-tabbar-v rail, role=tablist; tabs are .k-tab, so any k-tabs-* variant on host (pills, cards, folder, edge, ring…) styles them. ←/→ (↑/↓ on a rail), Home/End move focus; Enter/Space open (also fires "change" with the id); Delete, × or middle click close; Shift+F10 or right click = onContext; Mod+Shift+arrow moves a tab one place. Pointer drag reorders, and drops on any bar with the same group; onMove gets the landing bar's name and its new id order — the app updates its list and calls set. Wheel scrolls the strip sideways; [data-overflow] and onOverflow say when tabs are hidden. bar.scrollToActive(), .overflowing(), .setVertical(v), .focus(id), .active(), .items(), .move(info), .destroy()

// Builders. One rule for every control that holds a value: .value reads it and sets it silently, "change" bubbles from the control with the value in e.detail, and onChange gets the same value.
// kit.vtable and kit.table also fire "sort" { column, direction }. A dropzone reads its files with .files().
kit.text({ select: "Chọn…", remove: "Bỏ {name}" });  // replace the words the controls show and read out; call it before building them. Returns every word (keys: TextKey in kit.d.ts, js/base/text.js)
kit.combobox({ options, value, search, placeholder, disabled, onChange });  // searchable dropdown, one value; option { label, value, disabled }; .disabled
kit.combochip({ options, value: [], search, placeholder, disabled, onChange });  // searchable dropdown, many values as removable chips (chip buttons are no Tab stop; Backspace/Delete on the combobox drops the last chip); .disabled
kit.filter({ groups: [{ id, label, options: [{ label, value, color? }] | string[], collapse }], value: { id: [values] }, onChange, onDone });  // filter panel: a row of toggle pills per group (collapse = pills shown before a dashed "+N more"), selected ones mirrored as removable chips in the footer with Clear all / Done; .value, "change"; host it in kit.popover / kit.dialog
kit.calendar({ value, range, min, max, disabled, firstDay: 1, locale, onChange });  // month grid, ISO "YYYY-MM-DD" values; click the title for month and year views; range: true picks [from, to]
kit.datepicker({ value, min, max, disabled, firstDay, locale, placeholder, onChange });  // select-style trigger, calendar in a popover
kit.daterange({ value: [from, to], min, max, disabled, firstDay, locale, placeholder, onChange });  // same trigger, picks both ends, popover closes on the second click
// disabled: true turns datepicker and daterange off (so does .disabled = true). Any other value (all three) names days that cannot be picked: ISO day | [from, to] (null = open-ended) | (iso) => bool | an array of those, e.g. [["2026-12-24", "2026-12-26"], "2026-12-31", [null, "2026-01-01"], (d) => isHoliday(d)]
// A range can't stretch across a disabled day: after the first click, days past the nearest disabled day are disabled too.
kit.table(columns, rows, { variants: "striped hover compact sticky", sortable: true });
kit.vtable(columns, rows, { sortable, resize, pin, select: "single"|"multi", rowKey, onSelect, onEdit, onRow, children, expanded, pinTop, pinBottom });  // virtualized data grid, 100k+ rows; column { editable }; height via --k-vtable-h; .setRows(rows) .scrollToIndex(i) .selected() .clearSelection() .columnWidths() .expand(key) .collapse(key) .setPinned({ top, bottom }); children(row) nests rows ("toggle" { row, open }), pinTop/pinBottom stay put
// Header row bg (kit.table and kit.vtable): set --k-thead-bg on :root, a [data-theme] block, or any ancestor. Default: accent 10% on surface.
kit.tree(nodes, { selected, expanded, load, onSelect, onError, actions, toggleOnClick, icons, reveal, row, overscan, label, multi, onPick, onActive, wrap, tiles, decorate, drag: { canDrop, onDrop } });  // nav menu or folder view; node { id, label, icon, children | lazy }; icon is a kit icon name or any text (an emoji); icons: "emoji" draws 🗂/📂 folders (📂 = no file under it) and a per-kind file glyph; actions(node) -> buttons shown at the row end; rows carry data-id; keyboard + lazy load; virtualized, 100k+ nodes. Unique ids. Height grows to fit up to --k-tree-h (default 100dvh). multi: Mod+click / Shift+click / Shift+arrows / Mod+A pick rows, "pick" event + onPick(ids), .picked(), .pick(ids). drag: pointer drag onto a branch or below the rows (target null), a picked row carries all picked rows, Esc cancels. wrap: long names wrap, rows measured, still virtualized. node.header: a heading row (.k-tree-head), skipped by keys, never picked. tiles: leaves as tiles (.k-tree-tile, --k-tree-tile-w/-h/-gap) under their parent, Up/Down keep the column, .setTiles(on). decorate(rowEl, node) on every drawn row. onActive(node) when the keys move the active row. .reveal(id) (no select), .setActive(id) (move the active row, picks stay), .expanded(), .setExpanded(ids)
kit.decisiontree(nodes, { whenLabel, thenLabel, fields, maxDepth, onChange });  // editable if-this-then-that tree; node { label, text, children }; fields [{ key, label, hint, grow }] swaps the two inputs for one captioned input per field (node[key]); .value keeps other node props (an id); each row has its inputs, a collapse caret, add-branch-below and remove; .value reads the nodes back, .value = nodes or .setNodes(nodes) replaces them
await kit.folderpicker({ title, exclude: [paths], git: true });  // dialog: scanned git repos or a folder tree -> chosen path | null. Go side: kit.BindFolderPicker(router) adds folderpicker/ls + /scan; kitwails adds folderpicker/pick (native dialog, shown on Wails only) and filepicker/pick ({ path, title } -> { path }, the native open-file dialog; "" when cancelled)
await kit.pickFolder({ title, path });  // OS folder dialog on Wails (folderpicker/pick), kit.folderpicker elsewhere -> path | null
await kit.pickFile({ title, path });    // OS open-file dialog on Wails (filepicker/pick), a typed path elsewhere -> path | null
await kit.call("window/chrome");     // kitwails: { titleBar: "native" | "mac" | "frameless", maximised }. With Options.AppTitleBar the page draws the bar; window/minimise, window/maximise (toggle), window/close; event "window-state" { maximised }
await kit.remoteconnect({ title });  // dialog for opening the app from a phone: QR code, address, Copy, New token (confirmed). Go side: kit.BindRemote(router, kit.Remote{Info, Rotate}) adds remote/info + remote/rotate; build the URL with [dremote](https://github.com/quansaritasa/dremote) (Tailscale-only bind, persistent token). kit.qrSvg(text) is the bare QR as an SVG string
kit.pagination({ pages, page, onChange }); kit.rating({ max, value, onChange }); kit.avatar({ name, src, presence });
kit.bounce.attach(document, ".k-btn", { scale: .92, over: .06 }); // opt-in press spring -> detach(); kit.bounce.play(el) for a change no pointer caused
kit.bubble({ text, me, tip: "top"|"bottom"|"left"|"right", at: "30%"|"2rem"|"center", end, typing: true|ms, delay });  // chat bubble; the tip sits at `at` along its edge (end: from the far end; default and too-near spots clamp to the straight part, off the rounded corners); typing shows dots, a number swaps to text after that many ms; grows in from its tip; .say(text) swaps text and replays. CSS: k-bubble-tip-<side> + --k-bubble-at, k-bubble-in, k-bubble-typing
kit.chart(el, spec); kit.sparkline(data, { slot, area });

// Backend
await kit.transportName();                             // "electron" | "tauri" | "wails" | "http" | "wasm"
kit.setTransport({ name, call: async (method, args) => result, listen(event, cb) {} });  // custom host or tests

// Theme and utils
kit.theme.button(); kit.theme.set("dark"); kit.theme.next(); kit.theme.list;  // list = --k-themes: light, sage, mint, mist, lavender, blush, dark, midnight, charcoal
// An app with its own light/dark switch: <html data-k-theme="app">. The kit then follows html.dark and applies no saved or system theme.
kit.statusPill("blocked"); kit.statusClass("failed");  // done/running→success, blocked→warn, fail/stop/error→danger, to ship→primary, inbox/backlog/doing/new→info
kit.markdown(cacheKey, text); kit.inspector(opts); kit.store.get/set/del; kit.fmtDur(s); kit.fmtNum(n);
```

Some behaviour needs no JS call at all. kit.js handles it by event delegation: toggle buttons (`.k-btn-toggle`), `.k-swap`, `.k-seg` (fires `change`), `.k-tabs` (click and arrow keys, shows the `aria-controls` panel, fires `change`), sortable tables (`th[aria-sort]`), range fill, file drag-over, and ripple.

## Pick a layout

Plain HTML and classes, no JS unless the row says so. Each row links to the CSS that holds the recipe and the research that explains it.

| I want | Use | Recipe |
|---|---|---|
| Items stacked down, even gaps | `.k-stack`, gap `.k-gap-0`..`.k-gap-N` | [layout.css](../web/css/layout.css), [layout-primitives](research/layout-primitives.md) |
| Items in a line, centred | `.k-row` | [layout.css](../web/css/layout.css), [layout-primitives](research/layout-primitives.md) |
| A line that wraps (chips, tags, buttons) | `.k-row.k-wrap` | [layout-primitives](research/layout-primitives.md) (Cluster / Braid Inline) |
| Equal columns or a card grid | `.k-grid` + `.k-cols-2/3/4`; `.k-cols-auto` fills by width, minimum `--k-col-min` (13.75rem) | [layout.css](../web/css/layout.css), [layout-primitives](research/layout-primitives.md) |
| Main area plus a side panel | `.k-split` (`data-side="end"` for a supporting pane) | [layout.css](../web/css/layout.css), [app-shell-layouts](research/app-shell-layouts.md) |
| List and detail that stack on a narrow screen | `.k-split[data-pane="list"]` or `"detail"` shows one pane; `data-side="end"` + `data-sheet="bottom"` makes the end pane a sheet | [split-pane.css](../web/css/widgets/split.css), [app-shell-layouts](research/app-shell-layouts.md) |
| Sidebar that becomes a drawer or rail | `.k-shell[data-nav="auto"]`, or pin it with `drawer`, `rail`, `full` | [widgets/shell.css](../web/css/widgets/shell.css), [app-shell-layouts](research/app-shell-layouts.md) |
| Full-page head, main and foot, main scrolls | `.k-screen-grid` with `.k-area-head/-main/-foot` | [layout.css](../web/css/layout.css), [grid-page-shells](research/grid-page-shells.md) |
| Page with a sidebar spanning head and main | `.k-shell-areas` with `.k-area-side/-head/-main` | [layout.css](../web/css/layout.css), [grid-page-shells](research/grid-page-shells.md) |
| Labels and fields aligned across rows | `.k-form-h` (each `.k-field` is a subgrid) | [form.css](../web/css/form.css), [grid-page-shells](research/grid-page-shells.md) |
| Icon, text and meta aligned across list rows | `.k-list-cols` (each item is a subgrid) | [lists.css](../web/css/lists.css), [grid-page-shells](research/grid-page-shells.md) |
| Cards whose head, body and foot line up | `.k-card-align` (rows are a subgrid) | [display.css](../web/css/display.css), [grid-page-shells](research/grid-page-shells.md) |
| A strip that scrolls sideways | `.k-reel` (`.k-toolbar`, `.k-tabs`, `.k-seg` and `.k-pagination` are reels already) | [layout-primitives](research/layout-primitives.md) (Missing primitives) |
| A fixed-ratio box that crops its image | `.k-frame` (`--k-ratio`, default 1; `.k-avatar` is a frame) | [layout-primitives](research/layout-primitives.md) (Missing primitives) |

Copyable versions of the shell, list-detail, settings window, aligned form and dashboard recipes: [gallery-recipes.html](../templates/wails/web/gallery-recipes.html) (Copy button on each).

**Container query or media query.** Use a container query when the part sits in something that changes width (a split, drawer, dialog or shell): `.k-shell` and `.k-split-box` are size containers, so a part collapses by its own width, not the window's. Keep `@media` for page-level things (`.k-screen` padding) and as the fallback beside a container rule. A size container cannot restyle itself, so the query sits on a parent. Write thresholds in `rem`, because `em` inside a query follows the container's font size, and write the number out, because `var()` is invalid in a query ([app-shell-layouts](research/app-shell-layouts.md)).

**Size classes** (width, 16px root):

| Class | Width | Rule today |
|---|---|---|
| Compact | under 37.5rem | `.k-cols-2/3/4` become one column; form rows stack |
| Medium | 37.5rem to 52.5rem | `.k-cols-3/4` become two columns; `.k-split` stacks |
| Expanded | over 52.5rem | `.k-split` is two panes |
| Large | 75rem and up | full sidebar; no layout rule changes |

`.k-shell[data-nav="auto"]` picks drawer, rail or full from the shell's own width and writes `data-mode` and `data-size` on it ([widgets/shell.css](../web/css/widgets/shell.css)).

## Naming: how to pick a control and an effect

| Part | Pattern | Examples |
|---|---|---|
| Control | `k-<control>` | `k-btn`, `k-input`, `k-select`, `k-check`, `k-radio`, `k-switch`, `k-range`, `k-menu`, `k-table`, `k-chart` |
| JS builder | `kit.<control>()` builds `k-<control>` | `kit.table()` → `k-table`, `kit.vtable()` → `k-vtable`, `kit.tree()` → `k-tree`, `kit.combobox()` → `k-combobox`, `kit.combochip()` → `k-combochip`. Parts and CSS variables keep the full name: `k-vtable-row`, `--k-vtable-h`. Menus are the exception: `dropdown`, `contextMenu` and `menu` all render `k-menu`. |
| Intent | `k-<control>-<intent>` | `primary success warn danger info neutral`: `k-btn-danger`, `k-badge-success`, `k-alert-warn`, `k-switch-success` |
| Style | `k-<control>-<style>` | buttons: `outline soft flat link`; badges: `soft outline`; tabs: `pills boxed cards folder soft`, plus a border highlight on any of them: `edge edge-left ring` (colour `--k-tab-c`, thickness `--k-tab-edge`), e.g. `k-tabs k-tabs-cards k-tabs-edge`; inputs: `flat` |
| Size | `k-<control>-<size>` | `xs sm lg xl`: `k-btn-sm`, `k-input-lg`, `k-switch-sm`, `k-avatar-xl` |
| Shape | `k-btn-<shape>` | `round` (pill), `circle` (round icon), `square` (square icon), `block` (full width) |
| Effect | `k-fx-<effect>` | `lift press ripple glow pulse shine bounce spin shake slow none` |
| State | native / ARIA only | `:hover :active :focus-visible :disabled [aria-pressed] [aria-busy] [aria-invalid] [aria-selected] [aria-current] [aria-sort] [open]` |
| Token | `--k-<group>-<name>` | `--k-accent`, `--k-danger-soft`, `--k-h-sm`, `--k-r-lg`, `--k-fx-press`, `--k-chart-3` |

`--k-h-xs` and `--k-h-sm` never compute under 24px in any skin or OS root size (WCAG 2.5.8); `tests/skins/density_floor_test.py` checks it.

### AI chat panels: one background

`--k-chat-bg` sets the background of every AI chat panel: `k-bubble`, a markdown bubble (`.md-view.k-bubble`) and the `kit.reply` plan and tables. It is white by default, or `--k-surface` on a dark theme, where white would hide the text. Wire leaves it unset and stays clear; set it to `initial` to get a skin's own fill. Set it on `:root` or on one chat; the user's own bubble (`k-bubble-me`), the reply head and code blocks keep theirs. An app's own chat panel joins in with `background: var(--k-chat-bg, <its default>)`.

```css
:root { --k-chat-bg: #ecfdf5 }
```

### Effects: defaults, per theme, per control, per element

Every interactive control reads the same effect tokens:

| Token | Default | Meaning |
|---|---|---|
| `--k-fx-speed` | `.05s` | transition duration |
| `--k-fx-press` | `1` | scale while pressed (`1` = off); only on elements with `k-fx-press` |
| `--k-fx-lift` | `0px` | translateY on hover, only on elements with `k-fx-lift` |
| `--k-fx-shadow` | none | shadow on hover |
| `--k-fx-glow` | none | extra glow on hover; `k-fx-glow` sets it to the chat suggestion-bubble halo (1px accent edge plus a soft 6px glow) |
| `--k-fx-ring-w` | `2px` | hover ring width. The ring is on by default: every control keeps its resting border colour on hover and gets a ring coloured from its border (`--k-ring-line`, the accent when the border is transparent). `data-fx="no-ring"` on `:root`, a theme or a container turns it off inside, back to the strong-border hover. A control joins by declaring `--k-rest-line` and `--k-ring-line`. On classic, dense and soft, a button's hover ring is the suggestion-bubble halo instead; geo, ink and wire keep the flat ring |
| `--k-fx-ripple` | `0` | `1` = click ripple |
| `--k-fx-focus` | accent ring | focus ring on inputs |

```css
/* 1. a theme default for everything */
[data-theme="ocean"] { --k-fx-ripple: 1; --k-fx-press: .95 }
/* 2. one control type in one theme */
[data-theme="ocean"] .k-btn { --k-fx-lift: -2px; --k-fx-shadow: var(--k-shadow) } /* the lift only moves buttons that also carry k-fx-lift */
[data-theme="ocean"] .k-item { --k-item-y: -1px }      /* with k-item-raise / k-item-slide / k-item-raise-left, rows move on hover; plain rows never do */
```
```html
<!-- 3. one element: k-fx-* beats theme and control rules (!important on purpose) -->
<button class="k-btn k-btn-primary k-fx-lift k-fx-ripple">Save</button>
<button class="k-btn k-fx-none">No effects at all</button>
```

### Add a theme
Copy the `[data-theme="dark"]` block in `css/tokens.css` and rename it, change the values, then add the name to `--k-themes`. Every control, effect and chart picks it up. Chart colours (`--k-chart-1..8`) must stay colour-blind safe; check them with a palette validator before shipping.

## CSS files (`/kit/kit.css` imports them in this order)

| File | Contents |
|---|---|
| `css/tokens.css` | themes (light, dark), shared sizes/radii/speeds, effect tokens, chart palette |
| `css/base.css` | reset, focus ring, typography (`k-h1..3 k-label k-link k-mono k-muted k-small k-truncate k-clamp-2 k-sr-only`), icons |
| `css/layout.css` | `k-screen k-stack k-row k-wrap k-gap-0..6 k-grow k-fill k-scroll k-grid k-cols-2..4/auto (4 and 3 step to 2 columns under 52.5rem, all to 1 under 37.5rem; by container width inside .k-shell / .k-split-box, @media as fallback) k-split k-split-box k-pad*`, navbar, side nav, drawer, divider, indicator, join |
| `css/fx.css` | effect classes, skeleton (`k-skeleton`, tokens `--k-skel-w/-h/-r/-bg/-hi`), ripple, keyframes, reduced motion |
| `css/widgets/empty.css` | `kit.emptyState`: `k-empty-state`, `-symbol`, `-title`, `-detail`, `-action` |
| `css/widgets/skeleton.css` | `kit.skeleton` lines variant: `k-skeleton-lines`, `--k-skel-lh`, `--k-skel-gap` |
| `css/controls.css` | button (intents × styles × sizes × shapes, toggle, loading), swap, FAB, segmented, input / textarea / select / input group / icon input, checkbox, radio, switch, range, file, rating, field, group (`k-group`) |
| `css/form.css` | stacked form (`k-form`: equal gap between rows, hints and errors drawn inside the gap; `--k-form-row-gap` retunes it, clamped so messages never touch the next row), horizontal form (`k-form-h`, `k-form-h-end`: labels in one column, controls aligned in the next, stacked below 40em), floating label (`k-float`, `k-float-label`; the control needs `placeholder=" "`), `k-field-error` keeps its line when hidden so rows never jump |
| `js/controls/meter.js` | `kit.meter`: bar from value/min/max; fill switches to success/warn/danger from warn/danger or low/high/optimum |
| `css/display.css` | card, doc, log, empty, badge, chip, status, dot, avatar (+group, presence), table, data grid (`k-vtable`), tree (`k-tree`) |
| `css/widgets/dtree.css` | decision tree (`k-dtree`) |
| `css/lists.css` | kbd, stat, list, item, timeline, accordion, fold, chat bubble (tip, typing, grow-in), markdown view |
| `css/nav.css` | tabs (+pills, boxed), steps, breadcrumbs, pagination, progress (+indeterminate), radial, spinner, dots, tooltip (`data-tip`; with `kit.js` it is drawn above popups and scrollers) |
| `css/toolbar.css` | toolbar: `.k-toolbar[role="toolbar"]` one row that scrolls sideways instead of wrapping, `.k-toolbar-sep` divider, `.k-toolbar-end` pushes the rest right, `.k-toolbar-grow` takes the free space. With `kit.js`, ←/→/Home/End move focus between its controls (not inside text fields or selects) |
| `css/filter.css` | filter panel (`kit.filter`) |
| `css/overlay.css` | menu, combobox, combochip, datepicker trigger, popover, dialog, toast, alert |
| `css/widgets/calendar.css` | calendar, datepicker, daterange popover grid |
| `css/widgets/window.css` | `k-win*` floating window, `k-win-head` title row shared by win, dialog and drawer (`web/js/base/winhead.js`), settings search bar/nav/pane/user button, phone one-column rows, `k-set-group/row/line` |
| `css/widgets/chart.css` | chart grid/axes/marks/legend/tooltip/table, sparkline |
| `css/packs/color.css` | maps the optional color pack's `--cp-*` colors to kit tokens (unlayered) |
| `css/packs/md.css` | resets the optional markdown pack's `.md-view.md-editor` box inside `.k-doc` and `.k-chat-bot` (unlayered) |
| `css/widgets/chatbox.css` | `kit.chatbox`: head, message list, approval card, composer (`k-chat*`) |
| `reply/reply.css` | `kit.reply`: an agent reply drawn as typed blocks (`k-reply*`); a self-contained pack with `reply/reply.js`, see `go/reply/README.md` |
| `css/widgets/odometer.css` | rolling number: `k-odo`, `k-odo-col`, `k-odo-strip` |
| `css/widgets/hud.css` | HUD pieces: `k-hud-panel` (+`k-hud-frame`, `k-hud-edge`), `k-hud-tag`, `k-hud-lead`, `k-hud-link` |
| `css/skins/index.css` | Imports every skin's files (no `layer()` of its own); kit.css imports it once under `layer(dkit.skin)` |
| `css/skins/geo/tokens.css`, `css/skins/geo/ctl.css`, `css/skins/geo/more.css` | `[data-skin="geo"]` skin: tokens, then outline surfaces, cyan focus, mono caps labels, glow pulse, and extended control styling (imported last) |
| `css/skins/soft/tokens.css`, `css/skins/soft/ctl.css` | `[data-skin="soft"]`: rounded, filled fields with no frame, pill buttons and tabs, layered shadows, spring easing, tinted table header band |
| `css/skins/dense/tokens.css`, `css/skins/dense/ctl.css` | `[data-skin="dense"]`: compact sizing set only through the type, spacing and height tokens; flat hairline frames, spreadsheet-style table with a tinted header |
| `css/skins/ink/tokens.css`, `css/skins/ink/ctl.css` | `[data-skin="ink"]`: serif type, paper-tinted surfaces, uneven hand-drawn corners, hard offset shadow, small-caps table header on a blue wash |
| `css/skins/wire/tokens.css`, `css/skins/wire/ctl.css` | `[data-skin="wire"]`: hairlines only; transparent controls, outline buttons, badges and marks, light type, faint accent table header |
| `css/skins/terra/tokens.css`, `css/skins/terra/ctl.css`, `css/skins/terra/more.css` | `[data-skin="terra"]`: own palette and accent (ivory plaster, cream cards, periwinkle accent `--k-terra-c`, periwinkle head band under a terracotta roof line `--k-terra-roof`, terracotta headings, gold focus), light and dark; tokens, then surfaces, buttons, fields, and menus, tabs, tables, lists, status, popups, charts and scrollbar |
| `css/skins/arcade/tokens.css`, `css/skins/arcade/ctl.css` | `[data-skin="arcade"]`: own palette and accent (thick navy outlines and a solid lip under cards and buttons, yellow head band, purple accent `--k-arcade-c`, pill tabs and chips); buttons press down into their lip. Light and dark |
| `css/skins/league/tokens.css`, `css/skins/league/ctl.css` | `[data-skin="league"]`: own palette and accent (mint ground, white cards with soft grey frames and lips, blue head band and accent `--k-league-c`, orange focus, pill tabs); buttons press down into their lip. Light and dark |
| `css/skins/pixel/tokens.css`, `css/skins/pixel/ctl.css` | `[data-skin="pixel"]`: own palette and accent (square corners, hard ink outlines, block shadows down-right, brown head band with yellow text, blue accent `--k-pixel-c`, dashed focus); buttons press down into their lip. Light and dark |

Not ported from daisyUI because they're web-page parts, not desktop controls: carousel, hero, footer, device mockups, mask, diff, hover gallery, countdown.

## Charts (`kit.chart`)

```js
kit.chart("#sales", { type: "line", labels: months, series: [{ name: "Revenue", data: […] }, { name: "Cost", data: […] }],
                      format: (v) => "$" + v, axisFormat: (v) => "$" + v + "k", height: 260 });
kit.chart(el, { type: "donut", series: [{ name: "Done", value: 64 }, …], center: { value: "90", label: "runs" } });
```

| Type | Data | Hover |
|---|---|---|
| `line`, `area` | `labels` + `series[].data` | crosshair snaps to the nearest x and lists every series |
| `bar` (grouped), `stacked`, `hbar` | `labels` + `series[].data` | per-bar tooltip; others dim |
| `donut`, `pie` | `series[].value` | per-slice tooltip with % |
| `scatter` | `series[].data: [{x, y}]` | nearest point within 24px |
| `sparkline()` | `number[]` | none (inline trend) |

Built in:
- one y-axis
- fixed colour order: series `i` gets `--k-chart-(i+1)`, or set `series.slot` so a colour follows the entity when series are filtered
- legend for 2+ series, click to hide/show
- table view under each chart (accessibility, and values without hovering)
- 2px lines, 4px rounded bar ends, 2px gaps between fills
- draw-in animation (off under reduced motion), redraw on resize

Colours are CSS variables, so switching theme recolours charts without a redraw. Past 8 series, fold the rest into "Other" instead of adding colours. Scatter stays readable up to 3 series.

## Tests

```sh
go test -race ./...                                       # Go: router, dev server auth, assets, mounts, SSE, packs
(cd go/kitwails && go test -race ./...)                   # Go Wails host
python3 -m unittest discover -s tests -p "*_test.py"      # 190+ static & Chromium tests: controls, effects, charts, transports (needs playwright)
node --test hosts/electron/test/*.test.cjs                # Electron host: router, IPC wiring, app:// security & path guard
(cd hosts/tauri && cargo test)                            # Tauri host: router
```
Not run in default CI:
- `go/kitwails`: needs Go 1.26 and Wails.
- `cargo check --features tauri`: needs the Tauri system libraries (GTK/WebKitGTK on Linux).
- Real Electron and Tauri windows: the browser tests replace them with stand-ins that follow the same contract.

## Versioning

Tag `vX.Y.Z` for the root module (web, md, inspector, color, `go/kit`), npm packages (`@quansaritasa/dkit`, `@quansaritasa/dkit-electron`), and Rust crate (`dkit-tauri`). The Go submodule `go/kitwails` is versioned independently under Go's submodule tag format `go/kitwails/vX.Y.Z`.

## Skins

Set `data-skin="geo"` on `<html>` or any container to re-skin every control: outline surfaces, cyan glow, chamfered corners (`clip-path` from `--k-cut`), mono caps labels. It works with every theme and sets its own cyan accent (`--k-geo-c`, brighter on dark themes). Without the attribute nothing changes. `terra` also sets its own palette and accent (ivory plaster, periwinkle accent, terracotta roof line, gold focus, light and dark). Three game skins do too: `arcade` (thick navy outlines, a solid lip under cards and buttons, yellow head band, purple accent, pill tabs), `league` (soft grey frames and lips, no dark outlines, blue band and accent, orange focus) and `pixel` (square blocks, hard ink outlines, block shadows down-right, brown band with yellow text, blue accent); their buttons press down into the lip. Four more skins follow the theme accent instead of setting their own: `soft` (rounded, filled, elevated), `dense` (compact, flat, for data-heavy screens), `ink` (serif, paper, hand-drawn corners) and `wire` (hairlines only). Each one sets `--k-thead-bg`, so table and vtable headers and card heads (`k-card-head`) keep a tinted band. Card heads take `--k-card-head-bg` / `--k-card-head-ink` first when set. The gallery has a skin switch (saved in `localStorage` key `kit-skin`); the kit itself does not persist it.

`geo` sets these tokens (defaults live in `css/tokens.css`): `--k-corner`, `--k-cut`, `--k-clip`, `--k-surface-style`, `--k-ctl-bg`, `--k-bw`, `--k-bw-strong`, `--k-border`, `--k-border-strong`, `--k-glow`, `--k-focus-w`, `--k-focus-color`, `--k-ease-ctl`, `--k-fx-speed`, `--k-hud-c`, `--k-hud-cut`.

Add a skin: one folder `css/skins/<name>/`: `tokens.css` holds a bare `[data-skin="<name>"]` block (custom properties only), `ctl.css` (and any extra part) holds rules whose every selector starts with `[data-skin="<name>"]`; list its files in `css/skins/index.css` (tokens.css first, no `layer()`: kit.css imports that one file after `widgets/hud.css` under `layer(dkit.skin)`, so adding a skin never edits kit.css and never runs the whole test suite). `tests/skins/skins_test.py` guards every skin with no edits; add the `<option>` to the gallery skin switch so `gallery_skin_test` renders it.

User overrides on top of any skin: `kit.custom.set({ accent: "#e11d48", panel: "#fff7ed", bw: 2, depth: 3 })`. Keys: `text`, `bg`, `panel`, `head`, `accent`, `line`, and for `k-table` / `k-vtable` `thtext`, `thbg`, `rowtext`, `rowbg`, `altbg` (striped), `hovtext`, `hovbg`, `seltext`, `selbg` (CSS colours; they set the `--k-tbl-*` tokens), `bw`, `depth` (px; depth = the panel shadow's blur scale, glows centred with no y offset), `radius`, `scale` (multipliers; 1 = classic). It writes `--k-u-<key>` on `<html>` and lists the keys in `data-k-custom`; `css/custom.css` (layer `dkit.custom`, imported last) maps them onto the kit tokens and each skin's own accent, so they win over every skin. Saved in `localStorage` key `kit-custom` and applied on load; `custom.reset()` clears it, and `custom.css()` returns the same overrides as static CSS to ship instead.

Decision: a skin is a separate file that sets only the shape and behaviour tokens, so controls stay untouched and the classic look is the token defaults. `clip-path` clips the outer glow and the focus ring of the element it cuts, so chamfered controls carry glow as an inset shadow and border colour, and only unclipped surfaces use `--k-glow`; containers whose dropdown, tooltip or ring must overflow are never clipped. Reduced motion sets `animation: none` on the glow pulse, because the global rule only shortens it to 1ms, which would still flicker.

## Agent reply (`kit.reply`, `go/reply`)

Ask the agent for JSON Lines blocks, parse them in Go, draw them with one call. The parser finds block objects wherever they sit and keeps all other text as Markdown, so a reply that bends the format loses nothing.

```go
import "github.com/quansaritasa/dkit/go/reply"

sys := reply.PromptFor(reply.StyleDirect) // chat: header, md, table, code, choice, plan, end
sys := reply.Worker()                     // headless run: md, table, code, end; no header, choice or plan
blocks := reply.Parse(finalText, true)    // []reply.Block, JSON-ready
plain := reply.PlainText(finalText)       // the same reply as plain text
```

```js
node.append(kit.reply(blocks, { key: "run-7", onChoice: (v) => send(v) })); // onChoice optional: static options without it; each option shows its letter as a filled key, the page binds the hotkeys
```

Decision: the format and the parser live here, not in each app, so every agent UI draws replies the same way. `reply.Parse` is the one source of truth; the page never parses JSON Lines itself. The feature is kept separable: `go/reply/` is stdlib-only, and `web/reply/` reaches the rest of dkit only through `deps.js`. Both are guarded by boundary tests, and `go/reply/README.md` lists the steps to move it to its own repo.

## Chat box (`kit.chatbox`)

An AI chat to drop into any app. It fills its parent.

```js
const chat = kit.chatbox(node, {
  args: (mode) => repo ? { repo } : "Pick a repo first.",  // object, or function; a string blocks the mode
});
chat.show();   // call again when the subject changes; the same subject is not reloaded
chat.destroy();
```

Go side:

```go
hub, err := chat.New(chat.Config{                 // github.com/quansaritasa/dagent/chat
    Dir:   dataDir,
    Modes: []chat.Mode{{ID: "repo", Label: "Repo", Prompt: "...", Access: chat.AccessAsk}},
    Resolve: func(mode string, args map[string]string) (chat.Target, error) { /* check args */ },
})
kit.BindChat(app.Router, app.Events.Emit, hub)    // routes chat/*, event chat:event
```

- **System prompt:** each mode has a default in Go; the user can edit it in the box, and the edit is saved in `Dir`.
- **Access:** `ask` (default, every tool call shows an approval card), `read`, `full`.
- **Markdown:** load `marked.min.js`, `purify.min.js` and `md-editor.js` from `/kit/md/`; without them replies are plain text.
- **Other backends:** pass `backend` with the shape of `kit.chatBackend` (`modes, open, send, stop, approve, reset, setPrompt, subscribe`).

## HUD components (`k-hud-*`)

Four Geo-bot-style pieces. Each draws with `currentColor`, so `--k-hud-c` on any ancestor recolours it (default `--k-accent`).

```html
<div class="k-hud-panel"><svg class="k-hud-frame"></svg><span class="k-hud-tag">Geo</span> readout</div>
<div class="k-hud-lead" style="--k-hud-lead-len:4rem"></div>
<svg class="k-hud-link" width="120" height="24">
  <line class="k-hud-link-line" x1="4" y1="12" x2="104" y2="12"/>
  <polygon class="k-hud-link-head" points="102,7 114,12 102,17"/>
  <circle class="k-hud-link-dot" cx="4" cy="12" r="3"/>
</svg>
<script type="module">import * as kit from "/kit/kit.js"; document.querySelectorAll(".k-hud-panel").forEach(kit.hudFrame);</script>
```

`kit.hudFrame(panel)` fills the panel's `<svg class="k-hud-frame">` with the chamfered edge and corner dots, redraws on resize and returns `{ destroy }`. Without JS the panel keeps its clip-path, tint and blur.

Tokens (shared `:root`): `--k-hud-c` colour, `--k-hud-cut` chamfer size, `--k-hud-pad` panel padding, `--k-hud-blur` backdrop blur, `--k-hud-blink` blink and ping time, `--k-hud-flow` link dash flow time, `--k-hud-glow` glow offset and blur. `--k-hud-lead-len` sets a lead's length.

Decision: a separate `hud.css` keeps the set optional and out of the control files. One `currentColor` plus one `--k-hud-c` means a single variable recolours line, glow, dots and text together, and follows every theme through `--k-accent`. The chamfer is a `clip-path` polygon because `border-radius` can only round corners, not cut them, and the kit's rule is no fixed px. The edge is an SVG drawn by `kit.hudFrame` because SVG `points` take no CSS units, so a rem chamfer must be measured and converted. Reduced motion sets `animation: none` on blink, flow and ping, since the global rule only shortens them to 1ms, which would still flicker.
