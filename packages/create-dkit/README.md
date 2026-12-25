# create-dkit

Start a [dkit](https://github.com/quansaritasa/dkit) desktop app in under a minute.

```sh
npm create dkit@latest my-app                         # asks for the template
npm create dkit@latest my-app -- --template wails     # or electron, vite-react
```

| Template | Backend | Run |
|---|---|---|
| `wails` | Go, native window (Wails v3) | `go mod tidy && go run ./cmd/web`, desktop: `cd desktop && go mod tidy && go run .` |
| `electron` | Node, Electron | `npm install && npm start` |
| `vite-react` | none (in-memory), React on Vite | `npm install && npm run dev` |

The templates are the repo's `templates/<name>`, copied by `pack.js` on `npm pack` / `npm publish`
with in-repo paths swapped for the published npm packages and the latest Go release tags.

Develop: `node --test test/*.test.mjs`. Publish: `npm publish` from this folder (runs `pack.js`).
