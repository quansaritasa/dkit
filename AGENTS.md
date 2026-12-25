# Rules for dkit

## CSS units

Applies to `web/css/*`, `web/reply/*.css`, `templates/*/web/*.css` and any new kit CSS. Not to `web/md/*`, `web/inspector/*`, `web/color/*`, or `web/qr/*`, which are vendored: fix upstream and re-vendor, never edit here.

| Use | Unit | Rule |
|---|---|---|
| Type, spacing, radius, control heights, component sizes | `rem` | Through tokens: `--k-fs-*`, `--k-s-*`, `--k-r-*`, `--k-h-*`. Never a raw `px` for these. |
| Icons, spinners, anything sized to its own text | `em` | Scales with the element's font size. |
| Hairlines: 1-2px borders and outlines, focus rings, box-shadows | `px` | Must stay crisp, so never rem. |
| Motion distance (`translate` in keyframes, tooltip offsets) | `px` | Not text-sized. |
| Layout | `%`, `fr`, `minmax()`, `ch`, `min()`, `clamp()` | Fluid, not fixed. |
| Media queries | `em` | Follows the user's font size. |
| Full-height shells | `dvh` | `100vh` overflows behind mobile browser bars. |
| Root font size | `%` or unset | Never `px`: it overrides the user's browser setting. `base.css` sets `html[data-os="mac"]` to `87.5%` (14/16, body = 13px) and scales `--k-s-1..6` by 1/.875 so gaps keep their Windows pixel size; `js/os.js` sets `data-os`. |

Scales (all in `web/css/tokens.css`):

- Spacing, 4px base: `--k-s-0..6` = .125 / .25 / .5 / .75 / 1 / 1.5 / 2 rem.
- Type: `--k-fs-xs..3xl` = .6875 / .75 / .8125 / .9375 / 1.125 / 1.375 / 1.75 rem. `--k-fs-lg` is the body size.
- A value that is off the scale (5px, 7px, 9px, 13px) snaps to the nearest step. Do not add a one-off value.
- Component sizes that need a number the scale lacks use a `--k-<name>` override var with a rem default.

`.k-gap-N` sets `--k-gap` on its own element only: `@property --k-gap` in `layout.css` turns inheritance off. Keep it, or nested rows and stacks inherit the parent's gap.

## No fixed max width

Controls and panels never get an absolute `max-width` (no `rem`/`px` cap). Users may want them to stretch edge to edge on a big screen. `max-width: 100%` is fine; so are `min-width` and `fit-content`. Floating overlays (menu, popover, toast) and `.k-bubble` (a % cap) keep their caps: they size to content, not to the screen.

## Design principles

Before any UI or behaviour change, read `docs/ui-principles.md` (look: tokens, single-line text centring with `line-height: normal`, states, layout) and `docs/behavior-principles.md` (markup-first, ARIA state, keyboard, overlays, async, tests). A new single-line control with a fixed height goes in the `line-height: normal` list in `web/css/base.css` and in `tests/base/font_center_test.py`.
