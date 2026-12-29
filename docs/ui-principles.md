# UI design principles

Rules for any visual change in dkit (`web/css/*`, `templates/*/web/*.css`). Units and the max-width rule live in `AGENTS.md`; this file covers how a control should look and be built. Vendored `web/md/*`, `web/inspector/*`, `web/color/*`, and `web/qr/*` are fixed upstream, never here.

## 1. Tokens, not values
- Colour, type, spacing, radius, height, shadow and motion come from `--k-*` tokens in `web/css/tokens.css`. No raw hex, no one-off `px`/`rem` for those.
- A value off the scale snaps to the nearest step. A control that needs a number the scale lacks gets a `--k-<name>` override var with a token default.
- Every control must work in all themes, light and dark. Test one of each before shipping.

## 2. Single-line text is centred
Anything with a fixed height or `min-height` and one line of text (buttons, tabs, menu rows, heads, table headers, summaries, shortcut rows) must have `line-height: normal`.
- An explicit `line-height` such as the body's `1.5` leaves a fractional half-leading that Blink floors, so labels sit up to 1px high. On Windows, where the font falls back to Segoe UI, the offset is larger.
- Add the class to the `:is(...)` list in `web/css/base.css` (the "Single-line boxed controls" block) and to `tests/base/font_center_test.py`. Do not set `line-height` on the control itself.
- The kit ships Inter for text and JetBrains Mono for code (`css/fonts`, line gap 0). Never change `--k-font` or `--k-mono` to a font without matching metrics overrides.
- Multi-line or wrapping text (paragraphs, descriptions, chat bubbles) keeps a real line-height. For a taller row change the height token or padding, never the line-height.

## 3. Height and alignment
- Fixed control heights use `--k-h-*`; rows that may grow use `min-height`.
- Align children with flex `align-items: center`, not padding hacks or `position` offsets.
- Icons are sized in `em` so they follow the text. A `[data-icon]` slot in a button is `inline-flex`.
- Text that can overflow gets `min-width: 0` plus ellipsis; the row keeps its height.

## 4. Layout is fluid
- No absolute `max-width` on controls and panels. Overlays (menu, popover, toast) and `.k-bubble` keep their caps.
- Use `%`, `fr`, `minmax()`, `clamp()`; full-height shells use `dvh`.
- Check the macOS root scale (`html[data-os="mac"]`, 87.5%, spacing tokens `--k-s-1..6` scaled by 1/.875 to match Windows gaps) as well as Windows.

## 5. Naming
Follow "Naming: how to pick a control and an effect" in `docs/reference.md`: `k-<control>`, `k-<control>-<intent|style|size>`, state through native/ARIA attributes only (`[aria-selected]`, `[open]`, `:disabled`), never an ad hoc `.active` class.

## 6. States and effects
- Every interactive control has visible hover, `:focus-visible`, disabled and (where relevant) busy/invalid states, all through the shared `--k-fx-*` tokens.
- Disabled is `opacity` plus `not-allowed`, not a different colour scheme.
- Motion is short (`--k-fx-speed`) and respects `prefers-reduced-motion`.

## 7. Contrast and legibility
- Text and icon colours use the ink/text/muted/faint tokens; keep body text at AA contrast against its surface in every theme.
- Do not convey meaning by colour alone; pair it with an icon, label or ARIA state.

## 8. Before you finish
- Run `python3 -m unittest discover -s tests -p "*_test.py"`; add a test for any new alignment, spacing or state rule.
- Say in the summary which themes and which OS scale you checked. If you did not look at it in a browser, say so.
