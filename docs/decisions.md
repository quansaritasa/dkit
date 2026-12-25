# Decisions

One line per non-trivial decision: date, decision, reason, the rule that settled it. Newest on top.
dkit follows its own `north-star.md` (from 2026-12-25), **Deciding alone** rules 1-5. Earlier lines cite `../dcoder/north-star.md`.

| Date | Decision | Reason | Rule |
|---|---|---|---|
| 2026-12-25 | Folder rules in `north-star.md`: layer then feature, 15 source files max per folder, feature folder at 3 files, skins in `css/skins/<name>/`, tests mirror source, public paths never move | Flat folders (59 tests, 31 CSS files) hide meaning; grouping lets people and agents find code fast. Existing folders migrate in later tasks | owner |
| 2026-12-25 | dkit gets its own `north-star.md`: goals are any app onto dkit (`port-app.md`), any host and backend language, one spec per control (`control-spec.md`), worldwide use (`growth.md`) | The new goals are dkit's, not dcoder's; dcoder's dkit rules (200 lines, build in dkit first, tests) carry over | owner |
| 2026-12-22 | Keep the skin name `wire`; do not rename it to `flat` | dcoder saves `"wire"` in its settings and validates it (`settings/themes.go`), so a rename breaks saved settings and a sibling repo; `.k-card-flat` already exists, so "flat" would clash; the skin's trait is hairline frames, not just no shadow | 3, 4 |
| 2026-12-22 | `.k-log` takes `border: var(--k-bw) solid var(--k-border)` like `k-table-wrap`; geo sets `border: 0` on it | Its only edge was `--k-shadow-sm`, 2% ring in classic and transparent in wire; reusing the table's border keeps every skin's own border token (soft stays borderless, ink keeps its pen). Geo already frames it with an inset shadow, so a real border would double it | 3, 4 |
| 2026-12-22 | Leave the `k-log` border fix uncommitted with the earlier panel-shadow and button-edge work | The fix shares lines in `display.css` and `panel_shadow_test.py` with that uncommitted work, which this task did not create; it cannot be split by line, so the owner commits them together | 5 |
| 2026-12-22 | `table_head_center_test` averages four quarter-px shots; `.k-vtable-th` gets 1px slack; dense `.k-table th` gets 1px more top pad | The vtable head is its own snapped scroller layer, so its reading moves up to 1px with page size even averaged; the four-shot average showed dense headers 0.75px high in every layout | 4 |
| 2026-12-22 | Commit only this task's gallery/test/CSS changes; leave the uncommitted `kit.custom` work (and its hunks in shared files) out | The task did not create it, and it may not be finished; the owner commits it when ready | 5 |
| 2026-12-22 | ink `.k-vtable-th` gets `padding-bottom: var(--k-s-0)`; soft `.k-table th` drops its clear bottom rule (`border-bottom-width: 0`) | With the averaged test they read +0.75px and -0.75px off centre; each fix is one line on the scale | 4 |
| 2026-12-22 | `table_head_center_test` averages two shots half a CSS px apart | Glyphs snap to device pixels, so one shot reads up to 1px off depending on where the cell lands; any gallery change above the table flipped the result | 4 |
| 2026-12-22 | Moved the gallery's Display section to `gallery-display.js` | `gallery.js` was 258 lines; the 200-line rule. Same helper-passing shape as `gallery-popups.js` | 1, 3 |
| 2026-12-22 | Every `read_text()` in `tests/` passes `encoding="utf-8"` | Windows defaults to cp1252 and the sources hold UTF-8 (…, ←); smallest fix, no behavior change elsewhere | 4 |
| 2026-12-22 | Chat error rows use `k-alert k-alert-danger`, no new `k-alert-soft` rule | `.k-alert` is already soft; a rule would be dead CSS | 4 |
| 2026-12-22 | Gallery chat demos run on a scripted in-page backend, not `kit.BindChat` | The starter app binds no chat routes; the gallery already fakes folderpicker/remote routes the same way | 3 |
| 2026-12-21 | Commit on `main`; no push, no tag | North star: commit on the current branch, `main` included; never publish a release. Push stays the owner's call | 1 |
| 2026-12-21 | Use dcoder's north star for dkit | dkit has none; dcoder is the main dkit host and its file sets the dkit rules (build in dkit first, 200-line files, tests) | 3 |
| 2026-12-21 | Removed `.k-dialog-title`, `.k-dialog-bar`, `.k-dialog-grip`, `.k-drawer-head` and geo's mono-caps dialog title | One head class (`k-win-head`) means every skin styles all four the same; keeping the old classes would be dead CSS | 4 |
| 2026-12-21 | A drawer's Maximize fills the screen (100vw, or 100dvh for top/bottom) and hides the resize grip | Same meaning as kit.win's Maximize; the grip has nothing to resize at full size | 3 |
| 2026-12-21 | A movable dialog drags by the whole head, buttons excluded | Same as kit.win | 3 |
| 2026-12-21 | A dialog with no title that is not movable (a plain `confirm`) gets no head | Smaller and keeps short confirms compact; an empty head with a Maximize button on a one-line question adds nothing. One line to change later | 4 |
| 2026-12-21 | One shared `winHead()` in `web/js/base/winhead.js` for win, dialog and drawer | Reuse before writing; one place for buttons, tips and Maximize state | 3, 4 |
