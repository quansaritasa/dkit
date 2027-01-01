# go

Go packages hosts and apps import; each is one concern, tests sit next to their code.

- `kit/` — the Go side of the dkit contract (`call`, `emit`), the `kit.App` router, dev server and shared host features.
- `kitwails/` — runs a `kit.App` as a native desktop app with Wails v3: windows, native dialogs, file ops, PDF (its own `go.mod`).
- `filelist/` — arranges a folder's files for a file browser: viewer kind, grouping and sort.
- `reply/` — turns an agent's answer into typed blocks the page draws (see its `README.md`).
