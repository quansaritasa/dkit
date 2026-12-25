# go/reply — agent reply format and parser

One feature, two folders. Moving it to its own repo means copying both, plus the test:

| Part | Folder | Depends on |
|---|---|---|
| Go: prompt text, styles, JSON Lines parser | `go/reply/` (this folder) | Go standard library only |
| Page: `kit.reply` renderer and its CSS | `web/reply/` | dkit, only through `web/reply/deps.js` |
| Browser test | `tests/widgets/reply_test.py` | the dkit test harness (`tests/lib/kitpage.py`) |

Two tests fail if either part gains a dependency outside that list: `go/reply/boundary_test.go` for Go and `web/reply_boundary_test.go` for the page.

## API

```go
reply.PromptFor(reply.StyleDirect) // chat system prompt: header, md, table, code, choice, plan, end
reply.Worker()                     // headless run final-message format: md, table, code, end
reply.Parse(text, final)           // []reply.Block; finds block objects anywhere, keeps other text as md
reply.PlainText(text)              // the reply as bare text
reply.Wait(text, planOnly)         // "choice" | "plan" | "clarify" | ""
reply.SetOverrides(map) / reply.SetComm(id) // user-edited prompt parts and voice
```

## To move it out

1. Copy `go/reply/` and `web/reply/` into the new repo. Copy `tests/widgets/reply_test.py` with a harness that serves the page files.
2. In `web/reply/deps.js`, point the three imports at `/kit/kit.js`, or at copies of `el`, `markdown` and `copyBtn`.
3. In dkit, remove `reply` from `web/web.go`'s embed list, the `reply/reply.css` import in `web/kit.css`, the `reply/reply.js` export in `web/kit.js`, `ReplyBlock` and `reply` in `web/kit.d.ts`, the section in `docs/reference.md`, and `web/reply_boundary_test.go`.
4. In each app, change the import from `github.com/quansaritasa/dkit/go/reply` to the new module path.
