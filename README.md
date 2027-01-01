# dkit

[![CI](https://github.com/quansaritasa/dkit/actions/workflows/ci.yml/badge.svg)](https://github.com/quansaritasa/dkit/actions/workflows/ci.yml)
[![Go Reference](https://pkg.go.dev/badge/github.com/quansaritasa/dkit.svg)](https://pkg.go.dev/github.com/quansaritasa/dkit)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

**Live demo: <https://quansaritasa.github.io/dkit/>**

![One page switching through the classic, geo, soft, dense, ink and wire skins](docs/media/hero.gif)

A UI kit for web and desktop apps in plain CSS and JavaScript: themes, controls, layouts, effects and SVG charts, with no framework and no build step. One page runs unchanged in **any browser** (a static site, a web app or the phone) and on **Wails (Go)**, **Electron** and **Tauri (Rust)**. Layouts reflow by their own container, from a phone-width drawer to a wide desktop window.

## Demo

The gallery shows every control, state, effect, theme and chart on one page: [`templates/wails/web/gallery.html`](templates/wails/web/gallery.html).

Run it locally:

```sh
git clone git@github.com:quansaritasa/dkit.git
cd dkit/templates/wails
go run ./cmd/web        # then open the address it prints
```

## Features

| Area | What you get |
|---|---|
| Controls | Buttons, inputs, menus, tabs, tables and virtual tables, trees, steps, timeline, calendar, date and range pickers, command palette, shortcuts, dropzone, folder picker, decision tree |
| Layouts | Stack, row, grid, split and app shell primitives that size by their container: `.k-shell[data-nav="auto"]` turns the sidebar into a drawer, rail or full nav; `.k-split` stacks list over detail; a density multiplier (`--k-density`) scales spacing, type and control heights. Copyable recipes in the gallery |
| Surfaces | Dialogs (movable, maximizable), drawers, popovers, toasts, collapsible sidebar with icon rail, document tab bar (strip or rail, drag between bars) |
| Theming | Light and dark, plus presets: sage, mint, mist, lavender, blush, midnight, charcoal. Colours are CSS variables, so charts recolour without a redraw. Skins reshape every control: `data-skin="geo"` gives a wireframe hologram look |
| Charts | Line, area, bar, donut, pie and more as SVG, with draw-in animation (off under reduced motion) |
| Hosts | One transport contract (`kit.call`, `kit.on`) for a web server (Go), Electron, Tauri and wasm (Go routes in the page, for static hosting); the page never changes between them. No host at all works too: the kit is plain CSS and ES modules |
| Extras | Optional markdown pack, optional UI inspector, optional color picker, QR code dialog to open the app from a phone |
| Accessibility | Reduced-motion support, rem-based type and spacing that follow the user's font size (macOS root scales to 87.5%, spacing tokens compensate so gaps keep their pixel size) |

## Skins

A skin changes the shape of every control (outline surfaces, chamfered corners, mono caps labels) and works with every theme:

```html
<html data-theme="dark" data-skin="geo">
```

Without `data-skin` nothing changes. The gallery has a classic/geo switch in its navbar. See [Skins](docs/reference.md#skins).

## Quick start

```sh
npm create dkit@latest my-app     # once create-dkit is on npm; until then copy a template below
```

| Runtime | Start from | Run |
|---|---|---|
| Wails / Go | `templates/wails/` | `go run ./cmd/web` (browser) or `cd desktop && go run .` |
| Electron | `templates/electron/` | `npm i && npm start` |
| Vite + React | `templates/vite-react/` | `npm i && npm run dev` |
| Tauri | `templates/tauri/` | add `dkit-tauri` and run `cargo tauri dev` (see [the reference](docs/reference.md#start-an-app)) |

Use it from a page:

```html
<link rel="stylesheet" href="/kit/kit.css">
<script type="module">
  import * as kit from "/kit/kit.js";
  kit.toast("Saved", "success");
  const items = await kit.call("items/add", { text: "hi" });   // routed to the Go, Electron or Tauri host
</script>
```

No install, straight from a CDN (any page, no host):

```html
<link rel="stylesheet" href="https://cdn.jsdelivr.net/gh/quansaritasa/dkit@v0.9.1/web/kit.css">
<script type="module">
  import * as kit from "https://cdn.jsdelivr.net/gh/quansaritasa/dkit@v0.9.1/web/kit.js";
  kit.toast("Hello from dkit");
</script>
```

Packages (the npm ones are not published yet):

| Package | Name |
|---|---|
| npm (UI kit) | `@quansaritasa/dkit` |
| npm (Electron host) | `@quansaritasa/dkit-electron` |
| Go | `github.com/quansaritasa/dkit`, `github.com/quansaritasa/dkit/go/kit`, `github.com/quansaritasa/dkit/go/kitwails` |
| Rust | `dkit-tauri` |

## Repository layout

| Path | What |
|---|---|
| `packages/create-dkit/` | `npm create dkit` scaffolder |
| `web/` | The kit: `kit.css`, `kit.js`, layered `css/` and `js/` |
| `web/md/`, `web/inspector/`, `web/color/`, `web/qr/` | Vendored packs. Fix upstream, never edit here |
| `go/kit/`, `go/kitwails/` | Go router, dev server, and Wails v3 window |
| `go/filelist/` | File browser sort, group and Types filter (pure Go) |
| `hosts/electron/`, `hosts/tauri/` | Electron and Tauri hosts |
| `templates/` | Starters for Wails, Electron, Tauri and Vite + React |
| `bench/` | Cross-runtime benchmarks |
| `tests/` | Chromium and static tests, grouped like `web/js`: `lib/`, `base/`, `controls/`, `services/`, `widgets/`, `skins/`, `spec/`, `kit/` |

## Documentation

The full reference lives in [`docs/reference.md`](docs/reference.md): architecture, host APIs, the page API, naming of controls and effects, adding a theme, charts, tests and versioning.

## Development

```sh
go test -race ./...                                    # Go: router, dev server, assets, SSE, packs
(cd go/kitwails && go test -race ./...)                # Go Wails host
python3 -m unittest discover -s tests -p "*_test.py"   # Static & Chromium tests (needs playwright)
node --test hosts/electron/test/*.test.cjs             # Electron host
(cd hosts/tauri && cargo test)                         # Tauri host
npx stylelint@18.2.0 "web/**/*.css"                    # CSS syntax: unclosed blocks, unknown at-rules and properties
```

Conventions are in [`AGENTS.md`](AGENTS.md): rem-based CSS units, token scales, no fixed max widths. See [`CONTRIBUTING.md`](CONTRIBUTING.md) and [`SECURITY.md`](SECURITY.md).

## License

MIT. See [`LICENSE`](LICENSE).
