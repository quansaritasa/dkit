---
name: ui-control
description: Create a new dkit control, or fix and review an existing one, so it works the same in every skin, theme and OS and misses nothing. Use when the user asks to add, build, design, fix or polish a control, or says "ui-control". Holds the build steps, the owner's standing instructions and world-class UI standards (WAI-ARIA, WCAG 2.2, keyboard, touch, motion).
---

# ui-control — create or fix a dkit control completely

Goal: one change, every variant. Never patch the one spot the owner pointed at and stop. A new control ships in every existing skin from day one.
Related: `ui-geo` (geo look and clip-path traps), `ui-new-skin` (adding a skin).

## Create a new control
1. **Read the neighbours first.** Find the closest existing control (`web/css/controls.css`, `display.css`, `lists.css`, `nav.css`, `overlay.css`, `web/js/controls/`, `web/js/widgets/`) and reuse its tokens, classes and helpers (`web/js/base/dom.js`). Reuse before inventing.
2. **Name it:** CSS class `k-<name>` (modifiers `k-<name>-<mod>`, intents `-primary/-success/-warn/-danger/-info/-neutral`), JS API `kit.<name>`; both names match. Check `kit.d.ts` and the gallery for clashes.
3. **Base style** in the right `web/css/*.css` (each file ≤ 200 lines, split if needed; imported in `web/kit.css` under `layer(dkit.kit)`, before `hud.css` and the skins). Tokens only: sizes `--k-h*`, spacing `--k-s-*`, colours `--k-*`, `rem`. Cover every state in the matrix.
4. **JS** (only if it needs behaviour): `web/js/controls/<name>.js` (simple) or `web/js/widgets/<name>.js` (composite); export from `web/kit.js`, types in `web/kit.d.ts`. Markup stays static HTML/template; JS fills content and wires handlers. Keyboard and ARIA per the standards below. Value, `change`, `disabled` and words follow "The API every control shares" in `skills/control-spec/SKILL.md`: read it before writing the JS.
5. **Every existing skin.** List them with `ls web/css/skins/`; each `skins/<name>/` folder is a skin `[data-skin="<name>"]` (today: geo, cathedral and others). For each skin add rules for the new control in that skin's `ctl.css` or extra part (extend the family's existing `:is(...)` group first), following that skin's skill (geo: `ui-geo`). Skin files stay scoped, ≤ 200 lines, only 1px/2px literal px. If a skin truly needs no rule, say so in the reply and add a test proving the default looks right.
6. **Gallery:** sections are built in JS — add one with `section(...)` in `templates/wails/web/gallery/index.js` (or a `gallery-*.js` module if that file is full), showing every size, intent and state; data in `gallery/data.js`. `gallery.html` only holds the empty `#sections` and the skin/theme switchers. Add the class to `CONTROLS` in `tests/kit/gallery/gallery_skin_test.py` and check `tests/kit/gallery/gallery_classes_test.py`. Check it under each skin and theme in the switchers.
7. **Tests:** a behaviour test in `tests/` (files are named `*_test.py`), and the class added to a skin-look test (`skin_<name>_test.py`, e.g. `skin_geo_test.py`) when it is a new family. Run from the repo root: `python3 -m unittest discover -s tests -p "*_test.py"` (a bare `python3 -m unittest` finds **0 tests** — its default pattern is `test*.py`).
8. **Docs:** `docs/reference.md` (API, classes, tokens to override), `CHANGELOG.md`, `kit.d.ts`, and the contract in `web/spec/` with the `control-spec` skill (also when you change an existing control).
9. Finish with the **Sweep matrix** on the new control, then Workflow steps 6 and 7.

## Workflow (fixing an existing control)
1. **Reproduce** in the gallery (`make gallery`, or `pwsh scripts/gallery.ps1` on Windows; port 47821, served live from disk: reload after web edits, restart only after Go edits). Note the exact control, class (`k-xxx`) and the skin/theme/OS it fails in.
2. **Find the owner**: dkit CSS (`web/css/*.css`), a skin file (`skin-<name>*.css`), or the host app (dcoder etc.). Say which; if it is the app, give the owner a prompt for that repo.
3. **Fix at the root**: tokens and base rules first, a skin override only for a skin-specific look. No `!important`, no per-app hacks.
4. **Sweep** (matrix below). Fix every sibling and variant in the same change.
5. **Test**: add or extend a test in `tests/` and run `cd tests && python3 -m unittest <module> ...` naming the touched modules plus `skins_test skin_geo_test skin_tokens_test gallery_skin_test`; before finishing run the full suite from the root (`python3 -m unittest discover -s tests -p "*_test.py"`). Check the summary says tests ran, not "NO TESTS RAN".
6. **Verify visually** in the gallery for the matrix, then report what you swept and what you could not check.
7. **Ship** only when asked, with the `bump` skill (tag dkit, then bump the consuming repo). The owner restarts the app; a restart inside the reply cuts it off.

## Sweep matrix — check every cell that applies
- **Skins:** classic and geo (and any `skin-*`). Geo: chamfer edge lines, inset glow, no clipped overflow.
- **Themes:** light and dark (and the others in `themes_test`). Contrast holds in each.
- **OS scale:** `data-os="mac"` (smaller root, side padding 7px for buttons/menu rows, text inputs untouched) and Windows/Linux. Zoom in/out and 200% text size.
- **Sizes:** `sm`, default, `lg`; with icon only, icon + text, text only, long text, one letter.
- **Intents:** primary, success, warn, danger, info, neutral, plain.
- **States:** rest, hover, active/pressed, selected/current, focus-visible, disabled, readonly, invalid, loading, empty, indeterminate, dragging.
- **Siblings:** every control in the same family (btn/toggle/seg/tab/pill/menu-item; input/select/combobox/combochip/datepicker/daterange; table/vtable/tree/list).
- **Where it lives:** inline, in a popup/dialog/window/drawer, in a scrolling container, in a sticky header, in a narrow and a very wide layout.

## Owner's standing instructions (apply unasked)
- **Centering:** text and icons sit in the exact vertical and horizontal middle of buttons, selects, toggles, square icon buttons (one letter centred in its square).
- **Units:** `rem`/`em`/tokens, no px except 1px and 2px hairlines. No absolute `max-width` on a control or panel; it stretches on a big screen. Grouped buttons share one width when asked.
- **Overflow:** every list, segment, tab strip and menu scrolls and never clips: arrows plus drag-to-scroll, clicked item scrolls into view, a cue (fade/arrow) shows hidden items left or right. Collapsed sidebar shows icons only, no horizontal scrollbar; sidebars resize and toggle min/max.
- **Popups:** no autofocus on a button or the panel; opt-in focus of the first text input. Top-right window buttons put the tooltip below the icon. Position stays fixed while content changes. Dropdowns are custom `k-menu`s that never cover the trigger text; same left padding as text inputs; menu font small; context menu may show a title.
- **Tables/grids** (`k-table`, `kit.vtable`): scroll stops at the first row under the sticky header; no white strip above the scrollbar; sort cycle DESC → ASC → off; header background is an overridable token; 100k rows and zoom work.
- **Charts:** only the selected mark highlights; others keep their colour.
- **Readable:** selected/active text keeps contrast on its tint.
- **Overridable:** new colours/sizes are CSS variables or options, documented.
- **Naming:** `k-xxx` CSS and `kit.xxx` JS stay consistent. New or changed control: gallery section, test, docs/CHANGELOG.
- **Replies:** list what was swept and what could not be checked.

## World-class standards
- **Semantics and ARIA:** use native elements first (`button`, `dialog`, `popover`, `details`); otherwise follow the WAI-ARIA Authoring Practices pattern for the role (tabs, menu, combobox, listbox, tree, grid, dialog, tooltip, slider, switch). Correct `aria-selected/pressed/checked/expanded/current/sort/activedescendant`, labels for icon-only controls.
- **Keyboard:** everything works without a mouse. Tab order logical; arrow keys inside composite widgets (roving tabindex or `aria-activedescendant`); Home/End/PageUp/PageDown; Enter/Space activate; Esc closes and returns focus to the trigger; type-ahead in lists and menus; dialogs trap focus.
- **Focus:** always a visible `:focus-visible` indicator, ≥2px, ≥3:1 contrast against both the control and the page; never `outline: none` without a replacement; not hidden by `clip-path`, `overflow` or sticky bars (WCAG 2.2 Focus Not Obscured). Geo uses an inset ring because clip-path cuts outlines.
- **Contrast:** text ≥4.5:1 (large ≥3:1), UI parts and states ≥3:1, in every theme and skin; state is never colour alone.
- **Targets:** touch target ≥24×24 CSS px (WCAG 2.2 minimum), 44×44 on coarse pointers (`@media (pointer: coarse)`); no hover-only features; `touch-action` set for draggables and scrollers.
- **Text:** tolerates 200% zoom, long and untranslated strings (truncate with ellipsis plus a title, or wrap), RTL (use logical properties `inline-start/end`), `tabular-nums` for numbers, `text-wrap: balance/pretty` for headings/paragraphs, no clipped descenders (`line-height` not below 1.2 for text).
- **Motion:** transform/opacity only, 100–300 ms, one easing token; honour `prefers-reduced-motion` (stop non-essential animation); no layout-shifting animation; spinners and skeletons for loading with `aria-busy`.
- **Layering:** dialogs and popovers use the top layer (`<dialog>`, `popover`); no ad-hoc z-index; backdrop `inert` behaviour; scroll lock without layout shift (`scrollbar-gutter: stable`).
- **Scrolling:** `overscroll-behavior: contain` inside popups and panes; `scroll-padding` for sticky headers; `scrollbar-gutter`; no nested double scrollbars; momentum on touch.
- **Resilience:** `forced-colors` mode keeps borders and focus (system colours, no background-only state); `color-scheme` set so native parts match the theme; `prefers-contrast: more` bumps borders; works with browser autofill and IME composition (don't act on every keydown during composition); high-DPI hairlines stay 1px crisp.
- **Performance:** no layout thrash in scroll/resize handlers (rAF, `ResizeObserver`, passive listeners); virtualize big lists; `contain`/`content-visibility` for heavy panes; `will-change` only while animating.
- **State completeness:** every control defines rest, hover, active, focus, disabled, readonly, invalid, loading and empty; disabled stays legible and explains itself (title/`aria-describedby`).
- **Errors and feedback:** inline message tied by `aria-describedby`, `aria-live` for async results; destructive actions confirm or offer undo.
- **Consistency:** same control, same size, spacing, radius/chamfer, and behaviour everywhere; reuse an existing token or class before inventing one.
