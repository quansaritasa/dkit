# Changelog

All notable changes to `dkit` are documented in this file.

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
- GitHub Actions CI workflow (`.github/workflows/ci.yml`) testing Go, `kitwails`, Electron, Tauri, Playwright, and templates.
- `templates/tauri/` starter template and `bench/go.mod` module boundary.
