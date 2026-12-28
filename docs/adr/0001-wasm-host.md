# 0001. A wasm host for static hosting

Date: 2026-12-28
Status: Accepted

## Context
The gallery on GitHub Pages has no server, so the starter app page could not call `items`, `items/add` or listen for `items:changed`. A new host is a hard-to-undo host choice (`AGENTS.md`, **Logging decisions**). The kit itself keeps no build step.

## Options
- Mock the backend in page JS: shows nothing true about the Go routes and drifts from them.
- Host the dev server somewhere: needs a server, tokens and cost for a demo.
- Compile the Go routes to wasm and run them in the page: same routes, no server; costs a download and a build in CI.

## Decision
The wasm option, as a fifth transport named `wasm`, detected last (after setTransport, Electron, Tauri and the Go-served `/kit/transport.js`). `kit.js` imports `/kit/wasm/host.js`; where the file is absent the import fails quietly and the old "no backend found" error stays. `go/kit/wasmhost.go` (`kit.ServeWasm`) exposes `dkitWasm.call` and `dkitWasm.listen`, with the dev server's error mapping (user message as is, else "internal error"). `packages/wasm-host/build.sh` builds `templates/wails/cmd/wasm`, which imports the routes package and not the root package, so no web files are embedded. It uses TinyGo when it is on PATH and builds, otherwise standard Go. Only `scripts/pages.sh` and the Pages workflow build it; nothing generated is committed. Rules: north star 2 (faster to port and run anywhere), 3 (small, reversible).

## Consequences
- Measured with Go 1.27 standard compiler: `dkit.wasm` is 8.3 MB raw, 2.8 MB gzip (routes only, no embeds; `go/kit` pulls `net/http` and the feature routes). A probe of the whole template app with its embeds gave 9.4 MB raw, 3.1 MB gzip.
- Data is in memory and resets on reload; only the starter routes exist (no chat, folder picker or remote connect).
- `wasm_exec.js` must match the compiler, so it is copied at build time.
- TinyGo is a later step: it should shrink the file a lot, but `go/kit` importing `net/http` may block it until the wasm build excludes the server files.
- The Pages build needs Go on the runner (`actions/setup-go`).
