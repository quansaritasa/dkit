---
name: ui-geo
description: Design UI in the Geo bot style — see-through neon wireframe, glowing vertices, frosted chamfered HUD panels, mono type, calm motion. Use when the user says "ui-geo" or "geo-ui", "Geo style", "wireframe HUD look", or asks for a widget, panel, tag, badge, or mascot that should match the dcoder Geo bot. Also use when designing or fixing a dkit control under `[data-skin="geo"]` (web/css/skin-geo*.css).
---

# ui-geo — the Geo bot style

Portable: every value is inlined below, so it works in any repo. Reference implementation (only if present): dcoder `web/bot/bot.css`, `swarm.css`, `bot.html`.
Look: **a wireframe hologram**. Nothing is a filled solid. Everything is a thin glowing line in one colour.

> **Two parts. Pick one.** Principles → Checklist below are for the **Geo bot and its decorations** (mascot, HUD tags, particles). They do **not** apply to dkit controls: never give a control `pointer-events: none`, see-through opacity, `--cut: 7px`, or `!important`. For a dkit control under `[data-skin="geo"]`, skip to **dkit `[data-skin="geo"]` skin** — its rules win.

## Principles

1. **One colour per object.** Set `color: var(--c)`; every stroke, fill, dot, glow and border uses `currentColor`. Recolour = change one variable.
2. **Outline, not fill.** `fill: none; stroke: currentColor; stroke-linejoin: round`. Main line 2.2px, faint/secondary line 1.2px at `opacity .55`.
3. **Glow, not shadow.** `filter: drop-shadow(0 0 2px color-mix(in srgb, currentColor 70%, transparent)) drop-shadow(0 0 7px color-mix(in srgb, currentColor 35%, transparent))`. Two layers: tight + soft.
4. **See-through.** Body `opacity ~.78`; fades to `.28` when the pointer is near. Never takes the pointer: `pointer-events: none`.
5. **Vertices are dots.** Every corner of a polygon gets `<circle r="2.4">` filled with `currentColor`.
6. **Polygons only.** Shapes: hexagon, triangle, diamond, octagon, circle (+ faint meridian ellipses inside). Cycle them, never mix palettes inside one object.
7. **Calm motion.** Slow, uneven, never twitchy. Idle float 4.5s ease-in-out (±.4rem), sway 9s, dashed ring spin 24s, glow pulse 3s, blink 5s. Shape/hue change every 6–11s (random), spin-out + spin-in with `cubic-bezier(.3,1.3,.5,1)` (slight overshoot).
8. **Respect motion preferences.** `prefers-reduced-motion` and a "calm" mode: `animation: none !important`, no transitions except opacity/colour.

## Tokens

Use design tokens for everything except the bot hues. dkit names below; in a repo without dkit, define them on `:root` with these fallbacks: `--k-accent #2563eb`, `--k-surface` page background, `--k-text` body text, `--k-mono ui-monospace, monospace`, `--k-fs-xs .75rem`, `--k-fast .15s`, `--k-med .3s`, `--k-slow .6s`, `--k-ease ease`, `--k-danger #dc2626`, `--k-warn #d97706`, `--k-success #059669`, `--k-info #0284c7`.
Tokens: `--k-accent`, `--k-surface`, `--k-text`, `--k-mono`, `--k-fs-xs`, `--k-fast`, `--k-med`, `--k-slow`, `--k-ease`, `--k-danger`, `--k-warn`, `--k-success`, `--k-info`.
Colour change transition: `color 2.4s ease` (slow, fades between hues).

Bot hue palette (light / dark) — set `--bot-l`, `--bot-d`, then `--bot-c`; dark themes (`dark`, `midnight`, `charcoal`) use `--bot-d`:

| hue | name | light | dark |
|---|---|---|---|
| 0 | blue | #2563eb | #60a5fa |
| 1 | violet | #7c3aed | #a78bfa |
| 2 | teal | #0d9488 | #2dd4bf |
| 3 | rose | #e11d48 | #fb7185 |
| 4 | emerald | #059669 | #34d399 |
| 5 | sky | #0284c7 | #38bdf8 |
| 6 | fuchsia | #c026d3 | #e879f9 |

Amber stays unused by the head — it belongs to satellites (`--k-warn`). In packs use `--k-accent / success / warn / info` instead.
State colours: error = `--k-danger` + red shake; waiting = worried brows; success = confetti.

## Components

**Head** — `<svg viewBox="-64 -64 128 128" overflow:visible>`: radial glow (stop opacity .22 → 0), dashed ring `r=58` (`stroke-dasharray: 2 7; round caps; opacity .7`), frame group with one `.on` shape, two eyes (ellipse `rx 5.2 ry 10`, fill `currentColor 14%`, stroke 1.6, pupil `r 2.6`), smile path, optional brows/sparks/"?"/"!" marks. Size 7.5rem main, 5rem in packs.

**HUD panel (readout, name tag, tooltip)**
- Chamfered corners: `--cut: 7px; clip-path: polygon(var(--cut) 0, 100% 0, 100% calc(100% - var(--cut)), calc(100% - var(--cut)) 100%, 0 100%, 0 var(--cut))` (top-left and bottom-right cut).
- Background: `linear-gradient(160deg, color-mix(in srgb, currentColor 12%, transparent), transparent 70%), color-mix(in srgb, var(--k-surface) 90%, transparent)` + `backdrop-filter: blur(8px) saturate(1.3)`.
- Edge: SVG overlay path, `stroke: currentColor; stroke-width: 1.2`, glow via drop-shadow, 4 small vertex dots (`r 1.6`) at the corners.
- Padding `.32rem .65rem .38rem`; max-width `min(17rem, 60vw)`.
- Tag line: `font: 600 .55rem/1 var(--k-mono); letter-spacing: .16em; uppercase`, preceded by a blinking 0.3rem diamond (`clip-path: polygon(50% 0,100% 50%,50% 100%,0 50%)`, `steps(2, jump-none)` 1.1s).
- Text: `font: 500 var(--k-fs-xs)/1.4 var(--k-mono); color: var(--k-text)`.
- Leader line: 1px gradient from `currentColor` to 35% transparent, glow, round dot at the head end; gap `.9rem`.
- Open animation: leader grows (`.2s scaleY`), frame opens from the middle (`clip-path` from a centre line, `.32s cubic-bezier(.2,.8,.2,1)`), edge draws round (`stroke-dashoffset 1→0` with `pathLength=1`, `.55s`), text decodes. Close `.2s` squash.

**Pointer/connector** — dashed line `stroke-dasharray: 5 5`, flowing (`stroke-dashoffset` → -20, 1s linear), arrowhead filled, ping circle scaling to 1.8× with opacity .35.

**Trail / particles** — droplets (radial gradient, white 55% highlight), floor ripples (ellipse border 2px), comets, sparks (hex clip), ghost rings, bits. Always `currentColor` with `color-mix` glow.

**Name tags / badges** — same panel at small size; `max-width 11rem`, one line with ellipsis; kind is the HUD tag (uppercase), name the text; a lead gets a crown icon and `scale 1.15`.

## Rules for new work

- Markup in static HTML or templates, styles in CSS, JS only fills content and wires handlers. Follow the host repo's own layout rules first.
- No solid fills, no hard `box-shadow`, no rounded-card look, no emoji. Corners are **chamfered or sharp**, never `border-radius` (except circles/pills for particles).
- One accent per component. Do not use two hues inside one object.
- Fonts: `--k-mono` for all HUD text; no extra webfonts.
- Keep it self-contained: import nothing outside its folder; take colour and timing from tokens.
- Check both light and dark themes; light hues are darker, dark hues lighter.
- Respect the host repo's file-size and naming rules.

## Bot checklist before finishing

1. Recolouring needs one variable only.
2. Light + dark theme both readable.
3. `prefers-reduced-motion` and calm mode stop all animation.
4. Pointer passes through the decoration.
5. No filled solid shape, no `border-radius` card.

## dkit `[data-skin="geo"]` skin (controls in the dkit repo)

Files (all in `dkit/web/css/skins/geo/`, imported from `web/css/skins/index.css`, which `web/kit.css` loads after `widgets/hud.css` under `layer(dkit.skin)`, each ≤ 200 lines): `skins/geo/tokens.css` tokens only, `skins/geo/ctl.css` surfaces/buttons/menus/tabs/bubbles/tasks, `skins/geo/more.css` status/metrics/fields/nav/tree/scroll/grid/popups/charts. Guard: `cd tests && python3 -m unittest skins_test skin_geo_test skin_tokens_test gallery_skin_test` (`skins_test` = rules every skin shares, `skin_geo_test` = geo-only looks); full suite from the root: `python3 -m unittest discover -s tests -p "*_test.py"`. Docs: `docs/reference.md` → Skins.

### Hard rules
1. Every selector starts with `[data-skin="geo"]`. The bare `[data-skin="geo"] {}` block holds custom properties only. A new class must exist in the kit (test checks).
2. Only `1px` and `2px` literal px values. Everything else is `rem`/`em` or a token (`--k-cut` .4375rem, `--k-bw`, `--k-s-*`). No `max-width: <n>`.
3. Never hard-code colours. Cyan is `--k-geo-c` (follows light/dark); second accent `--k-geo-c2` (check, radio, switch, choice). Tints: `color-mix(in srgb, var(--k-geo-c) N%, transparent)`. Intent colours via `--k-c` / `--k-c-text`, fall back to `--k-geo-c`.
4. Reduced motion: any new `@keyframes`/animation is already zeroed by the `prefers-reduced-motion` block in `skins/geo/ctl.css`. Keep it that way.
5. A new file must stay ≤ 200 lines, so add to `more.css` or split to a new `skins/geo/<part>.css` and import it last.
6. Edit the CSS, then run the guard tests and look at `make gallery` with the geo switch (light and dark theme).

### Look recipe
- **Shape:** square (`border-radius: 0`), chamfered with `clip-path: var(--k-clip)` (top-left and bottom-right cut). Small boxes (check, switch) use their own `--k-ctl-clip` (.25rem), radio is an octagon, dots are rotated diamonds.
- **Fill:** outline surface. `background: transparent` or `color-mix(in srgb, var(--k-surface) 90%, transparent)`. Never solid accent fills.
- **Line:** frames `var(--k-border)` (55% cyan), dividers/hairlines `var(--k-line)` (30%), hover/active `var(--k-border-strong)` or `var(--k-geo-c)`.
- **Glow:** unclipped surface → outer `var(--k-glow)`. **Clipped element → inset only** (`inset 0 0 .5rem color-mix(... 30%, transparent)`), because `clip-path` cuts outer shadows, outlines and focus rings.
- **Hover:** cyan tint 10–14%. **Selected/current/pressed:** tint 18% + cyan text + `inset 0 0 0 1px var(--k-geo-c)` frame + inset glow. **Focus:** `inset 0 0 0 2px var(--k-focus-color)` plus inset glow (not `outline` on clipped elements).
- **Type:** labels, buttons, headers, tabs, badges, menu items → `font-family: var(--k-mono); text-transform: uppercase; letter-spacing: .08em` (`.12em` for headers/labels); buttons and summaries use `.85` of the normal size. Values and body text stay normal. Fixed-height controls keep `line-height: normal`.
- **Icons/SVG:** `stroke-linejoin: miter; stroke-linecap: square`; chart bars `rx: 0`; glow with `drop-shadow(0 0 .1875rem <colour>)`.
- **Sizes:** do not change heights, padding or width in the skin. Mac sizing (`--k-h-*`, `--k-pad-x`) belongs to `base.css`; geo only changes shape and colour.

### The chamfer-edge trap
`clip-path` removes the border on the two cut corners. Any new chamfered frame needs the diagonal line back:
- `::before` (top-left) and `::after` (bottom-right), `content:""`, size `calc(var(--k-cut) - var(--k-bw))`, `pointer-events:none`, `z-index:5`, gradient line coloured by `--k-edge-c` (default `var(--k-border)`).
- Frame must be `position: relative` (or `sticky` pair for a scrolling wrap like `.k-table-wrap`). Add the class to the existing `:is(...)` lists in `skins/geo/more.css` instead of copying the block.
- Elements whose `::before/::after` are already used (bubble, check, radio, switch, task, step, timeline, tree) need a different approach; check first.
- **Never clip** containers whose dropdown, tooltip or ring must overflow (`.k-select` menus, `.k-tip`, `.k-seg`, `.k-tabs-boxed`).
- Animated/scaling clipped elements (dialog open) need `will-change: transform` or a border half-draws.

### Checklist for a new control `.k-foo`
1. Does it have an outline surface, intent colours, hover, selected, focus, disabled? Cover each state above.
2. Add it to the nearest existing `:is(...)` group before writing a new rule.
3. Intent variants: ensure `[class*="-primary"]`-style classes recolour through `currentColor` / `--k-c`; plain (no intent) takes `--k-geo-c`.
4. Check light and dark themes, and the mac scale (`data-os="mac"`).
5. Add the class to a test in `tests/skins/skin_geo_test.py` (e.g. a `test_*_covered`) when it is a new family, and a gallery section in `templates/wails/web/gallery/index.js` (not `gallery.html`).
6. Update `docs/reference.md` Skins only if a rule or token changed, and `CHANGELOG.md`.

### Geo corrections the owner has made before
- Too rounded is the usual complaint: bubbles, dividers, list items, tree icons, timeline diamonds, tasks, accordion, list, navbar, sidebar, table, dropzone, filter, stat, sparkline, group (k-group), file, context menu, radial, chart cards all get square/chamfered frames (grep the lists in `skins/geo/more.css` first).
- Capitalised mono text widens buttons: keep the `.85` size and `.08em` tracking, so buttons do not grow.
- Checks, radios, switches and choices use the second accent `--k-geo-c2` (`light-dark(#0273ae, #0284c7)`, a blue), not cyan. Use the token, never the hex.
- Tab pills: selected fill is a cyan tint with cyan text, so the label stays readable.
- Status and meter are outline pills, never default fills; borders follow the geo line.
- Default dropdown lists are custom menus that must not pop over their trigger text.
- Also use the `ui-control` skill for the sweep matrix and standing rules.

