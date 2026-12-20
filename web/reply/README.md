# web/reply — kit.reply renderer

Page half of the reply feature. The Go half is `go/reply/`, and the full map and move steps are in `go/reply/README.md`.

| File | Role |
|---|---|
| `reply.js` | `reply(blocks, { key, onChoice })` builds `.k-reply` from the blocks `reply.Parse` returns |
| `reply.css` | `k-reply*` styles, using only `--k-*` tokens and the kit classes `k-row`, `k-chip`, `k-table`, `k-tasks`, `k-badge`, `k-log` and `k-btn` |
| `deps.js` | The only import from the rest of dkit (`el`, `markdown`, `copyBtn`) |

In dkit, `web/kit.js` exports it, `web/kit.css` imports the CSS, and `web/web.go` embeds this folder.
