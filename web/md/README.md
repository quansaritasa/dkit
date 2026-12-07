# vendor/md-editor

Browser builds copied in unchanged; do not edit by hand. To update, rebuild upstream and copy over.

| File | From |
|---|---|
| `md-editor.js`, `md-editor.css` | `md-editor` repo `dist/` (v0.10.56, `npm run build` at `0881485`) |
| `base.css` | `md-editor` repo `css/base.css` |
| `themes/modern.css` | `md-editor` repo `dist/themes/` |
| `marked.min.js` | `marked` 12.0.2 (peer dependency of md-editor) |
| `highlight.min.js` | `@highlightjs/cdn-assets` 11.12.0 (common languages; no theme CSS, `base.css` paints the `hljs-*` tokens) |

mermaid is an optional peer and is not vendored.
