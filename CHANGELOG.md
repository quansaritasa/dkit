# Changelog

All notable changes to `dkit` are documented in this file.

## [Unreleased]

- kitwails native shims (file clipboard, image clipboard, Trash, PDF export, print #12

### Added
- `kit.dialog({ resizable: true })` and `kit.windowize(box, head, { resize })`: a dialog sized from a corner grip (`k-dialog-resize`, `k-dialog-grip`) as well as dragged by its head. `windowize` works on a page's own markup, a `<dialog>` or a box centred in an overlay, so a static settings popup can move and resize. Guarded by `tests/services/dialogwin_test.py`.
- `k-sidebar-end`: a sidebar docked on the far side of the page (right in LTR), with the same rail, grip, flush style and toggle. Drag, arrow keys and rail tips follow its side, in RTL too. The gallery shell demo shows one. Guarded by `tests/widgets/sidebar_end_test.py`.
- App shell parts: nav groups that open and close (`k-sidenav-group` on a `details`, `k-sidenav-sub`), `k-sidenav-caption`, `k-sidebar-brand` and `k-sidebar-account` rows (`k-sidebar-mark`, `k-sidebar-text`), `k-sidebar-flush`, `k-navbar-flush` and the full-height `k-shell-page`. `[data-k-sidebar-toggle]` with `aria-controls` works from anywhere, such as a top bar. On the icon rail a click on a group opens the sidebar and that group, and rows keep their name for screen readers. New icons `sidebar upDown pin flask database clipboard sliders`. The gallery has a full-page demo, `gallery-app.html`. Guarded by `tests/sidebar_nav_test.py`.
- Tab designs `k-tabs-cards`, `k-tabs-folder` and `k-tabs-soft`, and a border highlight for the current tab that goes on any design: `k-tabs-edge` (top), `k-tabs-edge-left`, `k-tabs-ring`. `--k-tab-c` sets its colour, `--k-tab-edge` its thickness. Guarded by `tests/tabs_design_test.py`.
- `use-dkit` skill and `skills/use-dkit/dkit.py` (`inject`, `colours`, `spec`, `controls`, `check`, `serve`): put dkit into an existing app's own pages. `inject` adds the kit classes, links the kit and writes `dkit-app.css`, which gives kit controls the kit's look and leaves the app's CSS alone; `check` tests the page against the contracts and shows before, light and dark in one image. `examples/sprint-board` is a screen rebuilt from a screenshot. Guarded by `tests/use_dkit_test.py`.
- `<html data-k-theme="app">`: the kit follows the app's own `html.dark` instead of applying the saved or system theme at load. Guarded by `tests/theme_follow_test.py`.
- `kit.text({ … })` replaces or translates the words the core controls show and read out. Guarded by `tests/text_test.py`.
- `disabled` option and `.disabled` property on `kit.combobox`, `kit.combochip`, `kit.datepicker` and `kit.daterange`; single picker options can be `disabled` too.
- `kit.tree`, `kit.vtable` (with `select`) and `kit.dropzone` fire `change`; `kit.table` and `kit.vtable` fire `sort` `{ column, direction }`. `kit.tree`, `kit.vtable` and `kit.pagination` have `.value`.
- Control contracts: `web/spec/<layer>/<control>.kit.json` for all 79 controls, with parts, options, states, events, keys, tokens and examples. They ship in the npm package (`@quansaritasa/dkit/spec/*`) and the Go embed. `tests/speclib.py` checks them against the CSS, JS and `kit.d.ts`; `tests/spec_conformance_test.py` runs each one in a browser, and `tests/spec_proof_test.py` breaks every key, option and method to show a check notices. Types are plain JSON, `web/spec/control.schema.json` is the schema, and `internal` marks what may change. The `control-spec` skill writes and updates them.
- kitwails `Options.AppTitleBar`: the page draws the title bar, so an app can put its own row, such as tabs, there. macOS hides the strip (`MacTitleBarHidden`) and keeps the traffic lights over the page's top-left corner (about 78x28px); Windows and Linux go frameless. New routes `window/chrome` (`{ titleBar: "native" | "mac" | "frameless", maximised }`), `window/minimise`, `window/maximise` (toggle) and `window/close`, and a `window-state` event (`{ maximised }`) on maximise and restore. The page marks drag areas with `--wails-draggable: drag`. Guarded by `go/kitwails/window_test.go`.
- `kit.pickFolder({ title, path })` and `kit.pickFile({ title, path })` (`web/js/widgets/pickpath.js`): one call for "choose a folder / a file". On Wails they show the OS dialog through `folderpicker/pick` / `filepicker/pick`; in a browser or a host without the route they fall back to `kit.folderpicker` and a typed path. Resolve to the path, or `null` when cancelled. Guarded by `tests/pickpath_test.py`.
- kitwails `filepicker/pick`: the OS open-file dialog (one file), the file twin of `folderpicker/pick`. `{ path, title }` in, `{ path }` out, empty when cancelled; a folder or file `path` sets where the dialog starts. Guarded by `go/kitwails/filepick_test.go`.
- `go/filelist`: the file browser arranging that dview had in its `library` package, for any Go app. `Kind(name)` and `TypeKey(name)` (keys match `kit.js` `FILE_GLYPHS`), `SortModes` (name, modified, created, size; asc/desc; natural name order, created falls back to modified), the Types filter (`TypeOK`, `ToggleType`, `IsolateType`, `ToggleAll`, `AllTypes`, `NoTypes`) and `Arrange(entries, Opts{Group, Sort, Types}, nameMatch, contentHits)` into folder, date, type or flat groups with duplicate names flagged. Guarded by `go/filelist/filelist_test.go`.
- `kit.tree` icons: `icons: "emoji"` draws Qview's colour glyphs: 🗂 folders (📁 on Windows), 📂 for a folder with no file anywhere under it, and a per-kind file glyph (📝 md, ⌨ code, 📕 pdf, 🏞 image, ...). `node.icon` now takes any text (an emoji) as well as a kit icon name. New `fileglyph.js` exports `fileGlyph(name)`, `kindGlyph(kind)`, `folderGlyph(empty)`, `fileGlyphKind(name)`, `FILE_GLYPHS` and `hasFiles(node)` for rows and group headers a page draws itself. Guarded by `tests/tree_glyph_test.py`.
- `k-log` (the `kit.reply` code block) has a hairline border, the same as `k-table-wrap`. It had only the panel shadow, which is near invisible in classic and none in wire, so the block had no edge beside the bordered table. Geo keeps its inset frame instead (`border: 0`). Guarded by `tests/panel_shadow_test.py`.
- Panels share one shadow. `k-table-wrap`, `k-vtable`, `k-log` and the `kit.reply` head took the light `--k-shadow-xs` while cards and task lists took `--k-shadow-sm`, so in soft they looked flat and in ink they had no pen offset. All now take `--k-shadow-sm`; ink gives the log and reply head a pen frame, geo gives them its inner glow, and the depth slider reaches them. `kit.chatbox` log padding grows to 12px/16px: the 8px of the scroller cut the right side off the user bubble's shadow. Guarded by `tests/panel_shadow_test.py`.
- Classic buttons have a crisp edge again. At rest they drop the 1px blurred shadow under the border and the inner top line on solid intents; at 125-150% display scaling both smeared the darker border into a soft double line. Soft already did this. New hook tokens `--k-btn-sh` / `--k-btn-hi` let geo and dense keep their look, and the Customize depth slider still lifts classic buttons. Guarded by `tests/btn_edge_test.py`.
- Split: `.k-split` can now resize and fold. Add a `.k-split-grip` child to drag `--k-side` (`data-min` / `data-max`; main keeps `--k-split-main`, 10rem). Dragging below 70% of min, a double-click, Enter, or any `[data-k-split-toggle]` folds the side. ←/→/Home/End move the line. `data-side="end"` puts the side on the right, `data-rail` keeps a folded side as a 3.5rem rail, and `data-k-split-key` saves width and fold. New `kit.split()` and `kit.splitRestore()`; the side now never squeezes main below 10rem. Guarded by `tests/split_test.py`.
- Gallery: an "AI chat panels" section (`gallery-chat.js`) with a live `kit.chatbox` on a scripted backend (streaming, tool lines, approval, Stop, system prompt), `kit.reply` blocks, a composer toolbar, chat in a drawer, and the chat parts on their own; plus a "More controls" section for `k-toolbar`, input states, `kit.copyBtn`, `k-link`, truncate/clamp, spin/shake, card parts, empty state, `k-log` and `k-split`. Guarded by `tests/gallery_chat_test.py`.
- `kit.chatbox` error rows use `k-alert k-alert-danger` instead of `k-alert-soft`, a class with no rule (`.k-alert` is already soft). Every test reads files as UTF-8, so the suite also passes on Windows.
- ink `.k-vtable-th` and soft `.k-table th` text now sits in the middle of the header band (it was ~0.75px off). `tests/table_head_center_test.py` averages two shots half a px apart, so its result no longer flips with where the table lands on the page. The gallery's Display section moved to `gallery-display.js` (200-line rule).
- `kit.custom` + `css/custom.css` (layer `dkit.custom`, after every skin): user overrides for accent, text, header text, background, panel background, border colour, border width, shadow depth (px), corner radius and text size that work on top of any skin and theme. `custom.set/get/reset/css()`, saved in `localStorage` key `kit-custom`. The gallery has a Customize panel in a new right column. Guarded by `tests/custom_test.py`.
- Toolbar: `.k-toolbar` (`web/css/toolbar.css`) — one row of buttons, menu buttons, selects and switches that scrolls sideways instead of wrapping, with `.k-toolbar-sep`, `.k-toolbar-end` and `.k-toolbar-grow`. `kit.js` moves focus with ←/→/Home/End between its enabled, visible controls (text fields and selects keep their keys). Guarded by `tests/toolbar_test.py`.
- `kit.decisiontree` takes `fields: [{ key, label, hint, grow }]`: any number of inputs per row, each with a caption over it (placeholders vanish once a row is filled). `value()` keeps a node's other props, such as an `id`, as they were given.
- `go/kitwails`: native shims `ClipboardFiles`, `SetClipboardFiles`, `SetClipboardImage`, `Trash`, `ExportPDF` and `Print` (macOS and Windows; linux returns `ErrUnsupported`), also bound as kit routes `clipboard/files-read`, `clipboard/files-write`, `clipboard/image-write`, `fs/trash`, `page/export-pdf` and `page/print`.
- Skins `soft`, `dense`, `ink` and `wire` (`web/css/skin-<name>.css` and `skin-<name>-ctl.css`), listed in the gallery skin switch. Each one sets `--k-thead-bg`, so table headers keep a tinted band. `dense` changes size only through the type, spacing and height tokens.

### Changed
- **Breaking:** `kit.decisiontree` reads its nodes with `.value`, not `.value()`.
- **Breaking:** `change` of `kit.rating` fires on the `.k-rating`, not on the star, and inner inputs of `kit.decisiontree` and `kit.vtable` no longer leak their native `change`.
- `change` carries the value in `detail` on every control that holds one: `combobox`, `combochip`, `filter` (also `done`), `calendar`, `datepicker`, `daterange`, `rating`, `.k-btn-toggle` and `.k-swap` (was empty). Setting `.value` stays silent.
- `web/md`: md-editor synced to e8c4a65: Mermaid flowchart labels fit their boxes, edge label pills are no longer too tall, and the themes are updated. The pack now ships `mermaid.css`, `mermaid-modern.css` and `mermaid-charts.css`, which `base.css` imports; the last sync left them out, so pages got a 404. Guarded by `web/md/md_test.go`. Code block buttons are smaller, lighter and faded until the block is hovered or focused, and inline code text is fully opaque.
- The Clear all button of `kit.filter` and the gallery's sidebar button are now `k-btn-flat`. They used `k-btn-ghost`, a name with no style of its own, so they looked like default buttons; the name is gone from the kit.
- `kit.d.ts`: `kit.tree` has `reveal`, `icons: "emoji"` and `select(id, reveal)`, and the file glyph helpers (`fileGlyph`, `kindGlyph`, `folderGlyph`, `fileGlyphKind`, `FILE_GLYPHS`, `hasFiles`) are typed.
- `kit.shortcuts.help()` no longer has a "No shortcuts registered" message (`k-shortcuts-empty`): it could never appear, since `?` is always listed.
- `kit.combobox`, `kit.combochip` and `k-select` open a real listbox: the list is `role="listbox"` with `role="option"` rows and `aria-selected` (before: `menu` with `menuitemcheckbox`), and the search box is a `combobox` that names the list. Code or tests that look for `role="menu"` or `aria-checked` in these popups must change. Plain menus are unchanged.
- Template dev server (`cmd/web`) serves web files live from disk by default (`-live`): the app's `web/` and, in the dkit repo, the kit's `web/` and its packs, so edits show without a rebuild. The template pages load `web/dev-reload.js`: on the dev server it polls `/dev-stamp.txt` (every web file's modified time, served by `cmd/web` in live mode), swaps changed CSS in place and reloads the page on a JS or HTML change; it does nothing in a desktop host. New `kit.App.Kit` overrides the embedded `/kit/` files. `scripts/gallery.ps1` (Windows) builds and restarts the gallery on its fixed port, 47821.
- `kit.dialog` (titled or movable), `kit.drawer` and `kit.shortcuts.help` take the `kit.win` head in every skin: title, Maximize/Restore, Close, and a line from the left border to the right. One helper, `web/js/base/winhead.js`, builds it for all four. A drawer's Maximize fills the screen; its body now scrolls in `.k-drawer-body`. A movable dialog drags by the whole head. `.k-dialog-title`, `.k-dialog-bar`, `.k-dialog-grip` and `.k-drawer-head` are gone. Guarded by `tests/winhead_test.py`.
- Light themes (`light`, `sage`, `mint`, `mist`, `lavender`, `blush`): `--k-line` is a step darker, 1.4:1 against page and surface (was 1.17-1.27:1), so panel, field and table edges stay visible. Each mixes in its own `--k-line-strong`, so the hue is kept. Guarded by `tests/theme_line_test.py`.
- `tests/skins_test.py` guards every `skin-<name>*.css` group (scope, tokens, import order and layer, reduced motion, units) with no per-skin copy; `tests/skincss.py` holds the shared helpers. `skin_geo_test.py` keeps only geo looks.
- `tests/gallery_skin_test.py` renders every skin listed in the gallery switch and fails if a skin file has no option.
- `skills/ui-control`, `ui-geo`, `ui-new-skin`: correct test command, gallery file, `web/kit.css` path and skin import rules; fence the Geo bot rules off from controls.

### Fixed
- Geo skin: buttons joined with `k-join` (a split button) read as one chamfered shape — only the outer top-left and bottom-right corners are cut, the seams stay square. A menu inside the same wrapper no longer counts as the last button.
- `kit.tree` marks a loading row `aria-busy="true"`; it was an empty value, which reads as false, so the row was neither dimmed nor announced. `kit.chart` `destroy()` also takes `k-chart` off the target.
- `k-sidebar` folds smoothly to the icon rail: rows keep their place and the words fade, instead of rows re-centring and labels vanishing on the first frame.
- `.k-btn-square` and `.k-btn-circle` no longer shrink in a crowded flex row (the gallery's theme toggle was squeezed to ~15px wide). The gallery navbar puts the Skin and Theme pickers side by side, each with a visible label. Guarded by `tests/btn_square_test.py`.
- `.k-table-compact` (and so `kit.reply` tables) uses a `--k-head-h-compact` header (1.875rem, 30px; `dense` keeps `--k-h-sm`) instead of the full `--k-head-h` bar, so the header is no longer much taller than its rows; `dense` and `ink` keep the header text centred in it. Guarded by `tests/table_head_center_test.py`.
- Table headers centre their text vertically in every skin: `.k-table th` trims its text box to cap height and baseline (`text-box`), and `ink` balances its thick double rule. Guarded by `tests/table_head_center_test.py`.
- `soft` skin: `.k-tasks` and flat buttons (`.k-btn-flat`) take the panel shadow like cards, so they no longer lose their edge where soft drops borders. Guarded by `tests/skin_soft_test.py`.
- `win` / `settings`: Esc closes the window again when the page keeps a hidden `.k-menu` or `.k-popover`; only an open one takes Esc first (`tests/winesc_test.py`).

## [0.8.3] - 2026-12-20

### Added
- `go/reply`: the agent reply format and its tolerant JSON Lines parser, moved from dcoder so every app shares them. `PromptFor(style)` is the chat format (header, md, table, code, choice, plan, end). `Worker()` is the new final-message format for headless runs (md, table, code, end). `Parse`, `PlainText`, `Plain`, `Wait` and `MarkStale` read replies.
- `kit.reply(blocks, { key, onChoice })` and `css/reply.css`: draw a parsed reply as `k-reply*` markup. Choice options are static chips, or buttons when `onChoice` is given.

### Fixed
- `web/css/base.css`: Split `::-webkit-progress-value` and `::-moz-progress-bar` into separate `@media (forced-colors: active)` rules so browsers do not drop the combined vendor selector list.
- `web/css/tokens.css`: Darkened light-theme `--k-chart-axis` to `#57657a` so chart axis labels maintain `≥ 4.5:1` contrast across all light surfaces.
- `web/js/widgets/palette.js`: Saved `last` palette options only after `showModal()` and `render()` succeed.
- `web/js/controls/table.js`: Ignored `[role="combobox"]` descendants (`combobox`, `combochip`, `datepicker`, `daterange`) on clickable rows.

## [0.8.2] - 2026-12-20

### Fixed
- `templates/tauri`: Added required RGBA `src-tauri/icons/icon.png` for `tauri::generate_context!()` and added `connect-src 'self' ipc: http://ipc.localhost;` to CSP so Tauri 2 custom-protocol IPC is allowed.
- `web/css`: Verified and fixed all remaining WCAG 2.1 AA `< 4.5:1` contrast pairs across all 9 themes, surfaces, dark `--k-accent-hover`, light intent text tokens, and `data-skin="geo"` tints; preserved Firefox indeterminate `<progress>` and forced `HighlightText` check/radio marks under `@media (forced-colors: active)`.
- `web/js`: Replaced `[data-k-sub]` popover overloading with WeakMap parent-child ownership in `float.js` so popover → menu → submenu dismissal works cleanly; wired `onStart: teardown` into `settingsSearch` to prevent active-section leak/double-destroy; wrapped `palette()` setup (`items`, `showModal`, `render`) in `try/catch` to prevent permanent lock on throw; ignored interactive child controls in clickable `table` rows; made `transport.js` SSE parser handle CR-only `\r\r` terminators and EOF flush; handled `yMin: "auto"` in `scatter.js`.
- `go/kit/devserver.go`: Applied `callReadTimeout` and `Connection: close` before 401/403 early returns on `POST /kit/call`, and returned `413` on oversized trailing body bytes.
- `web/kit.d.ts` & `docs/reference.md`: Relaxed `table`/`vtable` generic constraint to `extends object` for TypeScript `interface` rows, fixed `TreeElement.expand/collapse` and `ChatBackend.send` return types, and documented `css/md.css` and `kit.store.del`.

## [0.8.1] - 2026-12-20

### Security
- `hosts/electron`: Made `attach()` IPC origin validation fail-closed when `senderFrame` or its URL is missing/empty; unified `resolve()` and `serve()` `/kit/` decoding via shared `resolveTarget()`, enforced exact `app://local` host match (`u.host`), fixed `withinBase()` for `..`-prefixed filenames, and returned a null body on `HEAD`.
- `go/kit`: Kept `callReadTimeout` active with `Connection: close` on malformed/oversized `/kit/call` bodies, hardened `sameOrigin()` with scheme/userinfo/path checks and default-port normalization (`:80`/`:443` and IPv6).

### Fixed
- `web/kit.css` & `web/css`: Imported `css/color.css` and new `css/md.css` unlayered so vendored `color-picker.css` and `md/themes/*.css` respect kit overrides; added `!important` to `@media (forced-colors: active)` rules; fixed remaining WCAG 2.1 AA contrast ratios across themes and `data-skin="geo"`; added `-webkit-backdrop-filter: none` for `.k-folderpicker::backdrop`.
- `go/kit/devserver.go`: Checked `rc.Flush()` errors and cleared write deadlines after each SSE frame via `http.ResponseController`; waited for `srv.Shutdown()` drain before `Serve()` returns.
- `web/js`: Fixed clickable `table` row keydown hijacking child buttons, title-less `drawer` `id="undefined"`, `scatter` null/non-finite point crashes, `transport` SSE chunked `\r\n` + multi-line `data:` parsing and `setTransport(null)` reset, `palette` stuck-open on `items()` throw, `sidebar` left-edge collapse at `0`, `tree` stale `onError` and `dblclick` on actions, `vtable` editor focus-steal, `setRows` while editing, and dangling `aria-activedescendant`, `menu` inside `.k-popover` dismiss & `lastBox` retention, `settings` search cleanup on close, and movable `dialog` `aria-labelledby` target; added `store.del()`.
- `web/kit.d.ts` & `hosts/electron`: Fixed TypeScript declarations (`bounce`, `avatar`, `bubble`, `fmtDur`, `fmtNum`, `statusPill`, `ChartSpec`, `registerScheme`) and added `"default"` ESM export to `@quansaritasa/dkit-electron`.
- `templates/tauri` & CI: Completed Tauri 2 starter (`Manager` import, `build.rs`, `capabilities/default.json`, `web/`) and added `actions/setup-go@v5` to the CI `browser` job.

## [0.8.0] - 2026-12-20

### Security
- `go/kit`: `HTTPHandler` now fails closed (panics) on empty tokens; enforces same-origin validation on `/kit/call` and `/kit/events`; adds `http.MaxBytesReader` (413) + trailing-JSON rejection, read/write/idle timeouts, SSE client cap & heartbeat, panic recovery, `X-Content-Type-Options: nosniff` & `Referrer-Policy: no-referrer`, and masks internal 500 error details.
- `go/kit` + `web/js/base/transport.js`: SSE `/kit/events` now accepts `Authorization: Bearer` headers and `httpTransport` streams events via `fetch` + `ReadableStream` so bearer tokens never leak in URL query strings.
- `hosts/electron`: Hardened `app://` `serve()` with `fs.promises.realpath` symlink containment, directory rejection, host/method checks, NUL-byte filtering, and `nosniff`; added `event.senderFrame` origin check in `attach()`.
- `web/js/controls/filter.js` & `web/js/base/dom.js`: Eliminated CSS injection in `filter` dots and prototype-property lookup into `innerHTML` in `icon()`.
- `go/kitwails`: Validated Windows URL schemes before HKCU registry write / `ShellExecute` and hardened macOS CGo `appswitch` bounds and UTF-8 checks.

### Fixed
- `web/js/controls/float.js`: Fixed `TypeError` crashes on window `resize` and document `scroll` while menus/popovers are open, and stacked Escape handling for nested submenus.
- `web/js/services/shortcuts.js`: Fixed explicit `ctrl+<key>` matching on Windows/Linux and prevented `Meta/Win+<key>` from triggering unmodified shortcuts.
- `web/js/widgets/chart/shared.js`: Prevented infinite loop in `ticks()` on large identical values and non-finite data.
- `go/kitwails/kitwails.go`: Wired `Windows: windowsOptions(o)` into `application.Options` so `Options.BrowserArgs` works at runtime.
- `web/css`: Fixed WCAG 2.1 AA color contrast across all 9 themes and `data-skin="geo"`, fixed `.k-btn-neutral` invisible text and dead `--k-c` fallbacks in `geo`, promoted `.k-menu`/`.k-popover` to browser top layer, fixed `var(--k-r-md)` undefined radius, fixed macOS button padding clobber on square/circle/FAB buttons, fixed `[data-tip]` overriding fixed/sticky/absolute elements, and added `forced-colors` (Windows High Contrast) support.
- `web/js`: Fixed SSR import safety across all modules, modal `win()` & `drawer()` focus traps, `popover` single-open & focus restoration, `calendar` disabled title after Today, `dropzone` duplicate `remove()`, `segscroll` outside-release click absorber, drag `pointercancel`/`lostpointercapture` cleanup, `folderpicker` tree observer cleanup, and `transport.js` `setTransport`/unlisten races.
- `hosts/tauri`: Eliminated redundant JSON `Value` clone/double-serde passes and masked panic `JoinError` details.

### Added
- Root `LICENSE`, `SECURITY.md`, `CONTRIBUTING.md`, `CHANGELOG.md`, and per-package `LICENSE`/`README.md` files.
- Full TypeScript declarations (`web/kit.d.ts`, `hosts/electron/index.d.ts`).
- GitHub Actions CI workflow (`.github/workflows/ci.yml`) testing Go, Electron, Tauri, Playwright, and templates.
- `templates/tauri/` starter template and `bench/go.mod` module boundary.
