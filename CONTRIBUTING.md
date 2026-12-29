# Contributing to dkit

## Design Rules

Before changing UI styles or component behavior, read:
- [AGENTS.md](AGENTS.md) — CSS unit rules (`rem` tokens, `em` icons, `1–2px` hairlines), no fixed `max-width` on controls/panels.
- [docs/ui-principles.md](docs/ui-principles.md) — tokens, single-line vertical centering (`line-height: normal`), contrast, states.
- [docs/behavior-principles.md](docs/behavior-principles.md) — markup-first, DOM/ARIA state, keyboard/focus, overlays, transport independence.

## Architecture Invariants (Enforced by Tests)

- `web/js/` layers are strictly unidirectional: `base ← services ← controls ← widgets` (`tests/base/layers_test.py`).
- Every JS file in `web/js/` and every CSS file in `web/css/` stays at or under 200 lines.
- Do not edit vendored bundles (`web/md/`, `web/inspector/`, `web/color/`, `web/qr/`); fix upstream and re-sync via `Makefile`.

## Running Tests

```sh
make test        # only what changed since the last green full run (dimpact)
make test-full   # everything; on a clean tree a pass moves the green snapshot
```

Or individually:
```sh
go test -race ./...
(cd go/kitwails && go test -race ./...)
node --test hosts/electron/test/*.test.cjs
(cd hosts/tauri && cargo test)
python3 -m unittest discover -s tests -p "*_test.py"
```
