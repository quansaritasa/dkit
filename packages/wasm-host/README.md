# wasm-host

Runs a dkit app's Go routes inside the page as WebAssembly, so a static host (GitHub Pages) gets a working backend. `kit.js` picks the `wasm` transport only when no Electron, Tauri, Wails or HTTP host exists, by importing `/kit/wasm/host.js`.

```sh
sh packages/wasm-host/build.sh <outdir> [appdir]   # appdir defaults to templates/wails
```

`outdir` gets `host.js`, `wasm_exec.js` (copied from the compiler that built the wasm, never committed) and `dkit.wasm`. Serve it at `/kit/wasm/` next to the kit; `scripts/pages.sh` does that.

- The app side is a `cmd/wasm` main: `app.Defaults()`, add routes, `kit.ServeWasm(app)` (`go/kit/wasmhost.go`). It must not import a package that embeds web files, or the wasm grows by megabytes.
- TinyGo is used when it is on PATH and builds; otherwise standard Go. `go/kit` pulls `net/http`, so TinyGo may not build it yet.
- Data lives in memory, like the dev server. Only the routes of that one `cmd/wasm` exist: no chat, folder picker or remote connect.
