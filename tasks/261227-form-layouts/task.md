# 261227-form-layouts

Form layouts for dkit fields: horizontal form, floating labels, stacked form with equal row gaps,
fields that never move when a message comes or goes. CSS in `web/css/form.css`; demo in the
Layouts tab of `templates/wails/web/gallery-forms.html`.

## Decisions

Decided alone by `north-star.md` → "Deciding alone" unless the owner chose.

| # | Decision | Why (rule) |
|---|---|---|
| 1 | Owner: add `k-form-h` (labels left) and `k-float` (floating label) | Owner's pick |
| 2 | New file `css/form.css`, not `controls.css` | Project rule: code files stay under 200 lines |
| 3 | `k-form-h` uses `grid-template-columns: subgrid`, stacks below 40em (same breakpoint as `filter.css`) | Rule 2: one class, no markup change for existing `.k-field`s |
| 4 | `k-float` needs `placeholder=" "` (CSS reads `:placeholder-shown`) | Rule 3: no JS, smallest change |
| 5 | Geo: resting fields get the same faint inset glow as resting buttons, neutral geo cyan unless `--k-geo-glow` or an intent's `--k-c` is set | Owner asked for no bare controls in Geo |
| 6 | Field spacing moved from `gap` to margins on known parts | Owner wanted no jumps; a password manager's injected node added a gap. Root fix, not a workaround |
| 7 | Error line height comes from its own font size × line-height, not `1lh` | Owner asked for a general fix; `lh` is missing in some WebViews |
| 8 | Owner: no jumping controls. `k-form` and `k-form-h` draw hints and errors inside the row gap, one line, ellipsis; an error hides the hint it shares the line with | Owner picked "reserve the line"; drawing it in the gap also gives the equal row spacing they asked for next |
| 9 | Row gap default stays at message line + `--k-s-1` either side (22.7px on mac, 24.8px at a 16px root) | Rule 2/3: built from tokens, so it already follows the OS root size and density skins (dense gives 18.7px); changing the default would move every form for no gain |
| 10 | `--k-form-row-gap` overrides the gap; it is clamped to at least a message line + `--k-s-0` either side, and the message is centred in whatever gap results | Rule 2: an outside user can retune it with one variable without breaking messages |
| 11 | Empty `[role=status]` / `[aria-live]` direct children of a form are visually hidden, not `display: none` | Rule 3: takes no row yet stays a live region for screen readers |
| 12 | Demo Sign-in status moved under its button as a `k-field-hint` | Rule 2: the card no longer grows on submit |
| 13 | Dev reload polls `/dev-stamp.txt` every 5s (was 1s), one named constant `EVERY_MS` in `dev-reload.js`; the `create-dkit` copy changed too | Owner asked for a longer period; 5s cuts requests 5× and still picks up a save quickly. Rule 4: keep both template copies in sync |
| 14 | Dev server default port 8765 → 8790 (`cmd/web` in both template copies, docs example); test and demo fake URLs keep 8765 | Owner: 8765 belongs to sprints-planner. 8790 was free; fake addresses in tests never bind, so leaving them avoids churn (rule 3) |
| 15 | Gallery app row "…" menu opens with `align: "end"` (option already existed on `kit.dropdown`/`kit.menu`) | Owner: the button sits in the app's corner |
| 16 | `place()` (menu, popover): `start`/`end` flip to the other edge when the menu would run off the window, instead of being shoved sideways; `start`/`end` are logical (RTL swaps them) | Rule 2 and goal 4 (RTL): edge-aligned by default anywhere, no per-call config needed near a corner |
| 17 | `place()` measures the menu with `offsetWidth/Height`, not `getBoundingClientRect()` | Root cause of a 4px misalignment: the `k-drop` open animation starts at `scale(.98)` |
