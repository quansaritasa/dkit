# Decisions

One line per non-trivial decision: date, decision, reason, the rule that settled it. Newest on top.
dkit has no north star of its own; it follows `../dcoder/north-star.md` (its main host, which names dkit), **Deciding alone** rules 1-5.

| Date | Decision | Reason | Rule |
|---|---|---|---|
| 2026-12-21 | Commit on `main`; no push, no tag | North star: commit on the current branch, `main` included; never publish a release. Push stays the owner's call | 1 |
| 2026-12-21 | Use dcoder's north star for dkit | dkit has none; dcoder is the main dkit host and its file sets the dkit rules (build in dkit first, 200-line files, tests) | 3 |
| 2026-12-21 | Removed `.k-dialog-title`, `.k-dialog-bar`, `.k-dialog-grip`, `.k-drawer-head` and geo's mono-caps dialog title | One head class (`k-win-head`) means every skin styles all four the same; keeping the old classes would be dead CSS | 4 |
| 2026-12-21 | A drawer's Maximize fills the screen (100vw, or 100dvh for top/bottom) and hides the resize grip | Same meaning as kit.win's Maximize; the grip has nothing to resize at full size | 3 |
| 2026-12-21 | A movable dialog drags by the whole head, buttons excluded | Same as kit.win | 3 |
| 2026-12-21 | A dialog with no title that is not movable (a plain `confirm`) gets no head | Smaller and keeps short confirms compact; an empty head with a Maximize button on a one-line question adds nothing. One line to change later | 4 |
| 2026-12-21 | One shared `winHead()` in `web/js/base/winhead.js` for win, dialog and drawer | Reuse before writing; one place for buttons, tips and Maximize state | 3, 4 |
