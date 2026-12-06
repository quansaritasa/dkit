# Refactor Plan: dkit layers, services, modules **(GRILLED 2026-12-06)**

## Goal and scope
- Give `web/js` an explicit layer structure with a one-way dependency rule, and make `go/kit` layering visible.
- In: `web/js/*`, `web/kit.js`, `go/kit` file names and docs, README layout table, one layer-check test.
- Out: CSS, `web/md`, `web/inspector`, `web/qr` (vendored), `hosts/*`, `go/kitwails`, `templates/*`, `bench/*`, any behavior or API change.
- Decisions (user, 2026-12-06): web deep paths (`/kit/js/tree.js`) may move, `kit.js` is the only public entry. Go stays one package, no import-path change.

## Current State
- `web/js` is 21 flat files. `core.js` (356 lines) mixes transport, DOM helpers, icons, dialog, theme, store, markdown, formatters. `core.js` and `toast.js` import each other.
- `controls.js` (427) holds 10 unrelated controls plus placement helpers and delegated behavior. `chart.js` (340) mixes config, tooltip, rendering. Both break the 200-line rule.
- Every widget imports `core.js` for one or two helpers; `chart.js` imports `controls.js` for `table`.
- `go/kit` is one package, 13 flat files, all under 140 lines: router, events, app, devserver, folderpicker*, remoteconnect, memfile.

## Target State
Dependency direction: `base` ← `services` ← `controls` ← `widgets`. A lower layer never imports a higher one. No cycles.

```
web/js/
  base/      pure helpers, no UI state: transport.js dom.js icons.js format.js os.js date-util.js
  services/  stateful/shared: toast.js dialog.js theme.js store.js shortcuts.js clipboard.js markdown.js
  controls/  float.js menu.js popover.js picker.js drawer.js table.js pagination.js rating.js avatar.js segscroll.js delegated.js
  widgets/   calendar.js datepicker.js window.js sidebar.js tree.js folderpicker.js remoteconnect.js palette.js dropzone.js inspector.js
             vtable/{index,select,resize,edit}.js   chart/{index,config,tooltip,render}.js
```
- `kit.js` re-exports the same names as today. Public `kit.*` surface identical.
- `go/kit`: file groups by name prefix, `doc.go` states the layers (core: router/events/app, transport: devserver, features: folderpicker/remoteconnect/memfile).

## Original specs
- Public API: every name exported by `web/kit.js` today (listed in its header comment). Capture with `node --input-type=module -e 'import * as k from "./web/kit.js"; console.log(Object.keys(k).sort().join("\n"))'` into `tasks/261206-layered-architecture/exports.before.txt` (may need a DOM stub; if it throws, use the Playwright test in Step 0.2).
- Tests: `python3 -m unittest discover -s tests -p "*_test.py"` (Playwright), `go test ./...`, `node --test hosts/electron/test`. Record pass counts in Step 0.1.
- Go: `Router`, `Hub`, `App`, `Serve`, `HTTPHandler`, `Bind`, `BindFolderPicker`, `BindRemote` unchanged.

## Findings
| # | Finding | Cost today |
|---|---|---|
| 1 | `core.js` has 7 responsibilities, 356 lines | Any helper edit reloads reasoning about transport and theme |
| 2 | `core`↔`toast` import cycle | Load order matters, comment-guarded |
| 3 | `controls.js` 427 lines, `chart.js` 340 | Breaks 200-line rule; recent segmented-control fix touched a 427-line file |
| 4 | Flat dir hides dependency direction | New widget can import anything |
| 5 | Go layering exists only in file names | Low cost; doc only |

## Affected Files
| File | Change | Depends on | Blocks |
|---|---|---|---|
| `web/js/core.js` | split into base/*, services/*, delete | Step 0 | 1.x |
| `web/js/toast.js`, `shortcuts.js` | move to services/, fix imports | 1.2 | 1.4 |
| `web/js/controls.js`, `segscroll.js` | split into controls/*, delete | 1.3 | 1.5 |
| `web/js/{calendar,datepicker,window,sidebar,tree,folderpicker,remoteconnect,palette,dropzone,inspector}.js` | git mv to widgets/, fix imports | 1.4 | 1.6 |
| `web/js/vtable*.js`, `chart.js` | move + split into widgets/vtable/, widgets/chart/ | 1.5 | 1.6 |
| `web/js/os.js`, `date-util.js` | move to base/ | — | — |
| `web/kit.js` | repoint `export *` lines | 1.x | — |
| `tests/layers_test.py` | create: import-direction + 200-line check | — | 1.7 |
| `README.md` | update layout table | 1.7 | — |
| `go/kit/*.go` | git mv for prefixes, add `doc.go` | Phase 1 | — |

## Invariants
- `kit.*` export names and signatures identical (diff `exports.before/after`).
- DOM output, CSS classes, data attributes identical. No CSS edits.
- Template gallery (`templates/wails/web/gallery.html`) and `tests/*` pass untouched, except path strings if a test names a deep `js/` path (grep first).
- Go import paths, `go:embed kit.css kit.js css js qr` still picks up subfolders.
- npm `exports "./js/*"` and `files: ["js"]` already cover subfolders; no `package.json` edit.

## Risks and unknowns
- **Uncommitted work:** `controls.js`, `controls.css`, `segscroll.js` are dirty on `main`. Commit or stash them first (Step 0.1) or the move mixes with that fix.
- `markdown()` and `copyBtn` placement is inferred from reading; confirm they have no other dependents (grep) before moving.
- Hidden consumers of deep paths (`/kit/js/x.js`) in templates: grep Step 0.3; any hit is repointed to `kit.js`.
- `delegated.js` (`install`) has load-time side effects; keep it imported by `kit.js` so it still runs once.
- Chart and vtable splits need a read of the full file; split points are proposed from section headers only (`Config`, `Tooltip`, `Public API`).
- No unit tests for JS; coverage is Playwright UI only. Manual: open gallery and click through once.

## Execution Plan

### Phase 1: web/js layers
- [ ] 0.1 Commit the dirty controls work (with the user's go-ahead); run all three suites, record counts.
- [ ] 0.2 Snapshot `kit.js` export names to `exports.before.txt`.
- [ ] 0.3 `grep -rn "js/[a-z-]*\.js" templates hosts tests README.md` — list deep-path users.
- [ ] 1.1 [layers] Write `tests/layers_test.py` (parse `import` lines, assert direction, assert each `web/js/**/*.js` ≤ 200 lines). Expect red.
- [ ] 1.2 [base] Create `base/{transport,dom,icons,format}.js` from `core.js`; `git mv os.js date-util.js base/`. Verify: unit tests green.
- [ ] 1.3 [services] Create `services/{toast,dialog,theme,store,clipboard,markdown}.js`; move `shortcuts.js`. Delete `core.js`. Cycle gone: toast imports `base/dom` only.
- [ ] 1.4 [controls] Split `controls.js` along its `// ----------` sections into `controls/*`; `segscroll.js` moves in. `delegated.js` holds `install`.
- [ ] 1.5 [widgets] `git mv` widgets; split `vtable*` and `chart.js` into folders ≤ 200 lines each.
- [ ] 1.6 [entry] Repoint `kit.js` exports; update the header comment paths.
- [ ] 1.7 [docs] README layout table; run `layers_test.py` green.
- [ ] Verify each step: `python3 -m unittest discover -s tests -p "*_test.py"`; after 1.6 also diff exports.

### Phase 2: go/kit
- [ ] 2.1 `git mv` feature files to `feature_*` prefix, add `doc.go` with the layer map. No code change.
- [ ] Verify: `go build ./... && go test ./...`; `go vet ./go/kit`.

## Rollback Plan
1. One commit per step: `git revert <sha>` or `git reset --hard <sha-before-step>` on the refactor branch.
2. Moves use `git mv`, so history follows. Before 1.2 nothing is deleted.

## Validation
- Each step: Playwright suite green (same count as 0.1), `layers_test.py` green from 1.7.
- After 1.6: `exports.after.txt` identical to `exports.before.txt`.
- Phase 2: `go test ./...` same count as 0.1.
- Manual: `templates/wails` dev server, open gallery, open a menu, dialog, chart, vtable, tree.

## Progress
- [ ] Phase 1 — not started
- [ ] Phase 2 — not started

---

*Last updated: 2026-12-06*
