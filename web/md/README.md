# vendor/md-editor

Browser builds copied in unchanged; do not edit by hand. To update, run `make sync-md` from the repo root (expects `md-editor` beside `dkit`, or pass `MD=path`). The synced md-editor version is in `VERSION`.

| File | From |
|---|---|
| `md-editor.js`, `md-editor.css` | `md-editor` repo `dist/` (`npm run build`) |
| `base.css`, `mermaid*.css` | `md-editor` repo `css/` (`base.css` imports `mermaid.css`, which imports the other two) |
| `themes/*.css` | `md-editor` repo `dist/themes/` |
| `marked.min.js` | `marked` 12.0.2 (peer dependency of md-editor) |
| `highlight.min.js` | `@highlightjs/cdn-assets` 11.12.0 (common languages; no theme CSS, `base.css` paints the `hljs-*` tokens) |
| `purify.min.js` | `dompurify` 3.4.15 (peer of md-editor >= 0.10.58, which sanitizes HTML by default and throws without it; load before `md-editor.js`) |

mermaid is an optional peer and is not vendored.
