# port-app: rebuild any app on dkit

Status: **an existing app moves to dkit with the `use-dkit` skill**, which injects the kit into the app's own pages. The full
pipeline below (a rebuilt copy, captured routes, new backend) is a spec, not built. Working name of the tool: `dclone`.
Steps 3 and 4 were done by hand once, from one screenshot: `examples/sprint-board`.

## Goal

Take an existing app — a web app, an Electron app, or an app already on dkit — and rebuild it on
dkit's architecture so that:

1. **Its own look becomes a dkit skin.** The original design ships as `[data-skin="<app>"]`, the
   default skin, next to geo, ink, soft, wire and dense. Users can switch skins at runtime.
2. **The UI uses dkit controls only.** Pages are built from `k-*` classes and `kit.*` builders, with
   no app CSS outside the skin files.
3. **Behaviour sits behind one contract.** Every backend call is a `kit.call` route or a `kit.on`
   event, so the backend can be rewritten in Go, Rust, Node or any other language without touching
   the page.

Use cases: porting an app between hosts (Electron → Wails), porting a backend between languages,
and cloning a site you own or are allowed to clone.

## Non-goals

- Pixel-perfect copies of widgets dkit does not have. Fidelity is token-level and layout-level,
  measured by a diff threshold (see Verify).
- Recovering backend logic. Only the contract (inputs, outputs, events) is captured. Business
  logic, the DB and auth are rewritten by hand.
- Copying third-party brand assets. The default skin is built from tokens (colours, radii, type
  scale); logos, licensed fonts and trademarks are not copied.

## The three layers

| Original app | Becomes in dkit | Existing dkit piece |
|---|---|---|
| **Look**: colours, fonts, radii, shadows, spacing | `web/css/skin-<app>.css` + `skin-<app>-ctl.css` | `--k-*` tokens, `ui-new-skin` skill |
| **UI**: DOM and widgets | page built from dkit controls | ~80 controls, `ui-control` skill |
| **Behaviour**: fetch, XHR, WebSocket, IPC | routes (`kit.call`) and events (`kit.on`) | router contract shared by Go, Electron and Tauri hosts |

## Input modes

| Source app | Steps run |
|---|---|
| **Not on dkit** (any web or Electron app) | all of 1–7 |
| **Already on dkit** | 5–7 only: routes are read straight from the router, page and skins are kept |

## Pipeline

| # | Step | In → Out | How |
|---|---|---|---|
| 1 | `capture` | URL or Electron app → `capture/` | Headless Chrome (CDP). Per screen: screenshot, DOM snapshot, computed styles. Logs every network request and, for Electron, every `ipcRenderer` / `webContents.send` message |
| 2 | `tokens` | computed styles → `skin-<app>.css` | Cluster colours into surface / text / line / accent / danger roles; collect font families and type scale, radii, shadows, spacing scale; map each onto a `--k-*` token |
| 3 | `map` | DOM → `spec/ui-map.json` | Recognise widgets and map each to a dkit control (`k-btn`, `kit.vtable`, `kit.tree`, `k-tabs`…). Heuristics first, AI for the rest. Widgets with no dkit equivalent become app-local controls, listed for review |
| 4 | `rebuild` | `ui-map.json` → `web/` | Generate pages that use only dkit classes and builders. Per-control looks that tokens cannot express go into `skin-<app>-ctl.css` |
| 5 | `contract` | request / IPC log → `spec/contract.json` + `fixtures/` | One route per endpoint or IPC channel (`items/add`), one event per pushed message (`items:changed`). Each keeps real sample args, result and event order |
| 6 | `backend` | `contract.json` → `backend/<lang>/` stubs | One handler per route that fails with `not ported` until it is written. Go first (`go/kit` router); Rust (Tauri router) and Node (Electron router) after |
| 7 | `verify` | original vs dkit build | Pixel diff per screen with the default skin (threshold, e.g. ≤ 3 %), plus replay of `fixtures/` over `POST /kit/call`. Prints a table: ported / mismatch / missing |

## Output layout

Same shape for every app:

```
<app>-dkit/
  spec/        contract.json · ui-map.json · pages.md   language-neutral
  fixtures/    route samples + original screenshots      test data
  web/         pages + css/skin-<app>*.css               switch skins with data-skin
  backend/go/  (later rust/, node/)                       handlers only
```

`spec/pages.md` lists each page: purpose, controls used, routes called, events listened to. With
`contract.json` it is enough for an agent to rebuild the backend in another language.

## `contract.json` shape

```json
{
  "routes": {
    "items/add": {
      "args":   { "text": "string" },
      "result": [{ "id": "string", "text": "string" }],
      "source": "POST /api/items",
      "status": "missing"
    }
  },
  "events": {
    "items:changed": { "data": "number", "source": "webContents.send('items-changed')" }
  },
  "host": ["menu", "tray", "globalShortcut:CmdOrCtrl+K", "fileDrop"]
}
```

`status` is one of `missing`, `stub`, `ported`, `mismatch`, and `verify` updates it. `host` lists
host-level features that are not routes (menus, tray, shortcuts, file drop, window chrome); each
needs a host-side implementation.

## Porting traps the scan must flag

| Trap | Why it breaks | Handling |
|---|---|---|
| WebKit vs Chromium (Wails on macOS / Linux) | CSS, scrollbars, `backdrop-filter`, date inputs and fonts render differently | caught by the pixel diff in step 7 |
| Node APIs in the renderer (`fs`, `child_process`) | not available outside Electron | turned into routes in step 5 |
| `localStorage` / IndexedDB | the origin changes (`app://` → `wails://`), so user data looks lost | flagged; migrate the data or move it to a host-side store |
| Drag regions | `-webkit-app-region` vs `--wails-draggable` | use dkit's title bar (`Options.AppTitleBar`) |
| Menus, tray, shortcuts, file drop | host APIs, not routes | listed under `host` in `contract.json` |
| Event bursts | ordering can change between hosts | event order kept in fixtures and checked on replay |

## Known limits

- **`map` is the hard step.** Heuristics cover common widgets (buttons, inputs, tables, tabs,
  trees, menus). Everything else needs AI and a human review of `ui-map.json`.
- **Fixtures cover only the paths captured.** Script the main flows once so `capture` can be rerun
  after each change to the original.
- **Auth and server-side state** cannot be captured, only stubbed.

## Build order

1. `capture` + `tokens` — the default skin, with no AI needed.
2. `contract` + `verify` — this alone serves the "already on dkit" mode.
3. `backend` stubs for Go.
4. `map` + `rebuild` — the AI-assisted step, last.
