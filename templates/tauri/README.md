# Tauri starter on dkit

Minimal Tauri 2 starter matching `templates/wails/` and `templates/electron/`.

## Run

1. Copy `templates/tauri/` and copy `web/` from `dkit` into `web/kit/` (or install `@quansaritasa/dkit`).
2. Update `dkit-tauri` in `src-tauri/Cargo.toml` from `path = "../../../hosts/tauri"` to `version = "0.8"`.
3. Run `cargo tauri dev` (requires Tauri 2 CLI and platform WebView libraries).
