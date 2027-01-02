---
name: ui-new-skin
description: Write a new skin for dkit (`[data-skin="<name>"]`, file `web/css/skin-<name>*.css`). Use when the user asks for a new dkit skin or theme-like re-style of every control, or says "ui-new-skin". For the geo skin itself use ui-geo.
---

# ui-new-skin — add a dkit skin

A skin re-shapes every control by setting tokens and a few rules. Controls stay untouched; the classic look is the token defaults. Reference implementation: `web/css/skin-geo*.css`; generic guard `tests/skins/skins_test.py` (covers every skin automatically), geo-only looks `tests/skins/skin_geo_test.py`; docs `docs/reference.md` → Skins. Read ui-geo for the geo look and its clip-path traps.

## Steps
1. **Pick the name** (`<name>`, lowercase, one word: it names the folder `web/css/skins/<name>/`). Ask the user for the look in one line (shape, colours, type) if not given.
2. **Create `web/css/skins/<name>/tokens.css`**: tokens only, in a bare `[data-skin="<name>"] { ... }` block. Set at least: `--k-corner`, `--k-cut`, `--k-clip`, `--k-surface-style`, `--k-ctl-bg`, `--k-bw`, `--k-border`, `--k-glow`, `--k-focus-color`, `--k-ease-ctl`. Define one accent (`--k-<name>-c`) with `light-dark(...)` so dark themes work. Defaults to compare against: `tests/skins/skin_tokens_test.py` `DEFAULTS`.
3. **Add rules in `skins/<name>/ctl.css`** (split extra parts into the same folder, e.g. `more.css`): every selector starts with `[data-skin="<name>"]`. Order: surfaces, buttons and fields, check/radio/switch, menus and tabs, tables and lists, status/metrics, popups, charts, scrollbars.
4. **Import** in `web/css/skins/index.css` (never `web/kit.css`, which imports that file once under `layer(dkit.skin)`), every file as `@import url("<name>/<file>.css");` with no `layer()` (it would nest), `tokens.css` first, and all of one skin's files together (after geo is fine).
5. **Guard**: `tests/skins/skins_test.py` already checks the new skin (scoped selectors, tokens-only bare block, required tokens, `--k-<name>-c: light-dark(`, classes exist, import order and layer, keyframes named `k-<name>-*` and zeroed under reduced motion, size, units). Do not copy it. Add `tests/skin_<name>_test.py` only for looks unique to the skin (model: `skin_geo_test.py`, using `skincss.scope/skins/strip`).
6. **Gallery**: add `<option value="<name>">` to `#skin-select` in `templates/wails/web/gallery.html`. `tests/kit/gallery/gallery_skin_test.py` `test_every_skin` fails until the switch lists every skin, then renders each one and checks `--k-corner`/`--k-clip` against the skin file.
7. **Docs**: one line in `docs/reference.md` (file table, the kit.css diagram, and Skins) and `CHANGELOG.md`.
8. **Verify**: `cd tests && python3 -m unittest skins_test skin_tokens_test gallery_skin_test` (plus `skin_<name>_test` if added), then the full suite from the root: `python3 -m unittest discover -s tests -p "*_test.py"`. Then `make gallery` and look at light and dark themes and `data-os="mac"`.

## Rules
- Each CSS file ≤ 200 lines; split into `-ctl` / `-more` / new files.
- Only `1px` or `2px` literal px; all else `rem`/`em`/tokens. No hard-coded colours; use the accent token and `color-mix(in srgb, ... , transparent)`.
- Do not change heights, padding or widths; sizing belongs to `base.css`.
- `clip-path` cuts outer glow, outline, focus ring and the border on cut corners: use inset shadows and add edge lines (see ui-geo); never clip containers with overflowing dropdowns or tooltips.
- Keyframes are named `k-<name>-*` and zeroed in an `@media (prefers-reduced-motion: reduce)` block with `animation: none !important` and `transition-property` (the guard checks both).
- A skin never persists itself; the app sets `data-skin` (gallery stores it in `localStorage` key `kit-skin`).

## Standing rules
Use the `ui-control` skill (sweep matrix, owner instructions, world-class standards) for every control or skin change.
