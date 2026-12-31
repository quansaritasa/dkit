# Fluid sizing and density audit

Research, 2026-12-31. Read from `web/css/tokens.css`, `web/css/base.css`, `web/css/skins/dense/tokens.css` and `ctl.css`. No CSS changed. Pixel values assume a 16px root unless noted. Utopia (utopia.fyi) is recalled from its public method, not re-checked live.

## Summary

- dkit has **no fluid sizing**. Every size is a fixed `rem`. Zero `clamp()` in the three files.
- Density is done by **redefining 27 tokens** in two places: the dense skin (`[data-skin="dense"]`) and `html[data-os="mac"]`. Each re-types every value by hand, so the three scales (classic, mac, dense) drift apart and cannot combine.
- Proposal: keep the named steps, derive them from **one base length and one `--k-density` multiplier**. Add an optional `clamp()` only for the display steps (`xl`..`3xl`), never for control text or heights.
- Dense breaks the 24px minimum target (WCAG 2.5.8) on `--k-h-xs` (20px) and `--k-h-sm` (22px). Mac breaks it too on the same two (19.6px, 23.1px).

## 1. Utopia in one paragraph

Utopia picks a min and max viewport (for example 320 and 1280px) and a type ratio at each end. Each step is `clamp(min, intercept + slope * 100vw, max)`, so it grows linearly between the two viewports and is flat outside them. Space steps use the same method with a multiplier ratio (s = 0.75x, m = 1x, l = 1.5x of the base). Right for marketing pages and long-form reading. Wrong for a desktop app: the window is almost always wider than 1280px, so the clamp would sit at its max and add only cost, and a control that changes height with window width makes rows shift while the user resizes. So fluid applies to headings and page gutters, not to controls.

## 2. Fixed tokens today

### Type (`--k-fs-*`), `tokens.css:147`

| Token | Classic | Mac (root 14px) | Dense | Dense/classic |
|---|---|---|---|---|
| `--k-fs-xs` | .6875rem = 11px | 9.6px | .625rem = 10px | 0.91 |
| `--k-fs-sm` | .75rem = 12px | 10.5px | .6875rem = 11px | 0.92 |
| `--k-fs-md` | .8125rem = 13px | 11.4px | .75rem = 12px | 0.92 |
| `--k-fs-lg` (body) | .9375rem = 15px | 13.1px | .8125rem = 13px | 0.87 |
| `--k-fs-xl` | 1.125rem = 18px | 15.75px | 1rem = 16px | 0.89 |
| `--k-fs-2xl` | 1.375rem = 22px | 19.25px | 1.1875rem = 19px | 0.86 |
| `--k-fs-3xl` | 1.75rem = 28px | 24.5px | 1.5rem = 24px | 0.86 |

Dense is a ratio of 0.86 to 0.92, uneven: small steps lose 1px, large steps lose 3 to 4px. Mac is a flat 0.875 because the root shrinks.

### Spacing (`--k-s-*`), `tokens.css:144`

| Token | Classic | Mac | Dense | Dense/classic |
|---|---|---|---|---|
| `--k-s-0` | 2px | 2px (not overridden, rem on a 14px root = 1.75px) | 2px | 1.00 |
| `--k-s-1` | 4px | 4px (.285714rem) | 3px | 0.75 |
| `--k-s-2` | 8px | 8px | 6px | 0.75 |
| `--k-s-3` | 12px | 12px | 8px | 0.67 |
| `--k-s-4` | 16px | 16px | 12px | 0.75 |
| `--k-s-5` | 24px | 24px | 16px | 0.67 |
| `--k-s-6` | 32px | 32px | 24px | 0.75 |

Mac rescales spacing by 1/.875 so spacing stays at the classic pixel values while type shrinks. `--k-s-0` is the one step mac forgets, and dense leaves it alone: it does not scale.

### Control heights, `tokens.css:152`

| Token | Classic | Mac | Dense | Dense, mac root |
|---|---|---|---|---|
| `--k-h-xs` | 1.5rem = 24px | 1.4rem = 19.6px | 1.25rem = 20px | 17.5px |
| `--k-h-sm` | 1.75rem = 28px | 1.65rem = 23.1px | 1.375rem = 22px | 19.25px |
| `--k-h` | 2.1rem = 33.6px | 2rem = 28px | 1.625rem = 26px | 22.75px |
| `--k-h-lg` | 2.5rem = 40px | 2.35rem = 32.9px | 1.875rem = 30px | 26.25px |
| `--k-h-xl` | 2.9rem = 46.4px | 2.7rem = 37.8px | 2.25rem = 36px | 31.5px |
| `--k-head-h` | = `--k-h-lg` | follows | = `--k-h` | follows |
| `--k-head-h-compact` | 1.875rem = 30px | 26.25px (not overridden) | = `--k-h-sm` = 22px | 19.25px |
| `--k-ctl-h` | = `--k-h-lg` | follows | = `--k-h` | follows |
| `--k-ctl-icon` | 1.125rem = 18px | 15.75px | 1rem = 16px | 14px |

Note `--k-h` (2.1rem = 33.6px) and `--k-h-xl` (2.9rem = 46.4px) are off the 4px grid, as are the mac heights. The mac values (1.4, 1.65, 2.35, 2.7rem) are hand-fitted so the pixel result lands near 20/23/28/33/38.

### Other fixed sizes

- Radius `--k-r-xs..lg` .25 / .375 / .5 / .75rem (dense .125 / .1875 / .25 / .3125rem), `--k-r-pill` 999rem.
- Scrollbar `.5rem` (base.css), focus outline `2px`, `--k-focus-w` 3px (dense 2px), `--k-bw` 1px.
- Chamfer `--k-cut` and `--k-hud-cut` .4375rem (dense `--k-cut` .25rem, `--k-hud-cut` not overridden).
- Touch floor: `@media (pointer: coarse)` sets form fields to `16px !important`. Dense body at 13px and mac at 13.1px both fall under it on touch, which is correct (iOS zoom guard).
- `.k-textarea` `min-height: 5rem`; `.k-icon svg` 1.05em (glyph follows its text, good).

## 3. Where dense overrides, one by one

`skins/dense/tokens.css` redefines: `--k-r-xs/sm/r/lg` (4), `--k-fs-xs..3xl` (7), `--k-s-1..6` (6), `--k-h-xs..xl` (5), `--k-head-h`, `--k-head-h-compact`, `--k-ctl-h`, `--k-ctl-fs`, `--k-ctl-icon` (5), plus non-size tokens (shadow, focus width, border, bw). That is **27 size tokens** re-typed by hand. `skins/dense/ctl.css` sets no height, padding or width, as its header says. It does set three type values by token (`.k-card-title`, `.k-table th`, `.k-vtable-th`) and one padding by `calc(var(--k-s-2) + .0625rem)`; that `.0625rem` is a fixed 1px that does not scale with density.

Not scaled by dense: `--k-s-0`, `--k-hud-cut`, `--k-hud-pad` (uses `--k-s-2/4` so it follows), `--k-hud-blur`, scrollbar width, `.k-textarea` min-height, the `.0625rem` trims. Not scaled by mac: `--k-s-0`, `--k-head-h-compact`, `--k-ctl-icon`'s derivation (fixed `1.125rem` so it shrinks with the root, which is intended).

Specificity trap: `html[data-os="mac"]` (0,1,1) beats `[data-skin="dense"]` (0,1,0). If an app puts `data-skin="dense"` on `<html>` on macOS, the mac spacing and height values win over the dense ones, and only the dense type sizes (which mac does not set) survive. Dense + mac on one element is therefore not a supported combination today. Test before trusting it; not verified in a browser here.

## 4. Proposal: one scale, density as a multiplier

Keep every public token name. Change only how the values are produced.

```css
:root {
  --k-density: 1;           /* classic 1, dense .85, mac handled by the root font-size, not here */
  --k-unit: .25rem;         /* 4px grid */
  /* space: whole multiples of the unit, scaled by density */
  --k-s-1: calc(var(--k-unit) * 1 * var(--k-density));
  --k-s-2: calc(var(--k-unit) * 2 * var(--k-density));
  --k-s-3: calc(var(--k-unit) * 3 * var(--k-density));
  --k-s-4: calc(var(--k-unit) * 4 * var(--k-density));
  --k-s-5: calc(var(--k-unit) * 6 * var(--k-density));
  --k-s-6: calc(var(--k-unit) * 8 * var(--k-density));
  /* type: body step 15px, ratio 1.125 between steps below xl, bigger above */
  --k-fs-lg: calc(.9375rem * (.6 + .4 * var(--k-density)));
  --k-fs-md: calc(var(--k-fs-lg) * .87);  --k-fs-sm: calc(var(--k-fs-lg) * .8);
  --k-fs-xs: calc(var(--k-fs-lg) * .73);
  /* control heights: text line plus 2 * pad, floored at 24px */
  --k-h:  max(1.5rem, calc(2.1rem * var(--k-density)));
  --k-h-xs: max(1.5rem, calc(1.5rem * var(--k-density)));   /* floor: never under 24px */
  --k-h-sm: max(1.5rem, calc(1.75rem * var(--k-density)));
}
[data-skin="dense"] { --k-density: .8 }
```

Rules behind it:

1. **Density is one number.** Space scales by it directly. Type scales by a damped factor (`.6 + .4 * density`), so dense at .8 gives 0.92 of the type and 0.8 of the space, matching the observed dense/classic ratios (type 0.87-0.92, space 0.67-0.75) more evenly than today's hand values.
2. **Floors are in the token.** `max(1.5rem, ...)` on `--k-h-xs/sm` makes the 24px target a property of the scale, not of each skin author remembering it.
3. **Mac stays a root font-size change**, because that is what gives native 13px text. Its spacing compensation (`1/.875`) is the same idea as a density factor; it could become `--k-density: 1.143` set only on `s-*`, removing the six hand-typed rem values.
4. **Fluid only where it helps:** `--k-fs-xl/2xl/3xl` and page gutters. Example for `3xl`: `clamp(1.5rem, 1.25rem + 1.25vw, 1.75rem)` (Utopia-style: 24px at 320px, 28px at 640px+). Cap the max where a desktop window will sit, so it is effectively fixed in an app and only helps a narrow browser tab. Control type and heights stay non-fluid.
5. **Narrower alternative** if one multiplier is too invasive: keep today's tokens, add the `max(1.5rem, ...)` floors in dense and mac only, and derive dense spacing as `calc(classic * .75)`. Smaller change, fixes the target problem, keeps three scales.

### Token table: today vs proposed (16px root)

| Token | Classic today | Classic proposed | Dense today | Dense proposed (.8) |
|---|---|---|---|---|
| `--k-s-1` | 4px | 4px | 3px | 3.2px |
| `--k-s-2` | 8px | 8px | 6px | 6.4px |
| `--k-s-3` | 12px | 12px | 8px | 9.6px |
| `--k-s-4` | 16px | 16px | 12px | 12.8px |
| `--k-s-5` | 24px | 24px | 16px | 19.2px |
| `--k-s-6` | 32px | 32px | 24px | 25.6px |
| `--k-fs-lg` | 15px | 15px | 13px | 13.8px |
| `--k-fs-md` | 13px | 13px | 12px | 12px |
| `--k-fs-sm` | 12px | 12px | 11px | 11.0px |
| `--k-fs-xs` | 11px | 11px | 10px | 10.1px |
| `--k-h-xs` | 24px | 24px | 20px | 24px (floor) |
| `--k-h-sm` | 28px | 28px | 22px | 24px (floor) |
| `--k-h` | 33.6px | 33.6px | 26px | 26.9px |
| `--k-h-lg` | 40px | 40px | 30px | 32px |
| `--k-h-xl` | 46.4px | 46.4px | 36px | 37.1px |

Proposed values fall within 1.5px of today's dense values except the two floored heights, `s-3` (9.6 vs 8px), `s-6` (25.6 vs 24px) and `s-5` / `h-lg` / `h-xl`, which grow slightly; a density of .75 would match `s-*` better and `h-lg` exactly. Pick the number by looking at a dense page, not from this table.

## 5. Contrast and hit targets density would break

### Hit targets (WCAG 2.5.8 AA: 24 x 24 CSS px, or 24px of clear spacing)

| Case | Size | Result |
|---|---|---|
| Classic `--k-h-xs` | 24px | pass, at the limit |
| Classic `--k-h-sm` | 28px | pass |
| Mac `--k-h-xs` | 19.6px | **fail** |
| Mac `--k-h-sm` | 23.1px | **fail** by 0.9px |
| Dense `--k-h-xs` | 20px | **fail** |
| Dense `--k-h-sm` | 22px | **fail** |
| Dense `--k-h` | 26px | pass |
| Dense + mac root (if both applied) | `h` 22.75px, `h-lg` 26.25px | `h` and below fail |
| `.k-btn-xs` (controls.css:41) | uses `--k-h-xs` | inherits the failures above |
| `.k-file::file-selector-button` | `--k-h-sm` | inherits |

Mitigation, in order of cost: raise the token floors (section 4, rule 2); or keep the visual box small and extend the hit area with a transparent `::after` or `min-block-size` on the clickable ancestor; or rely on the spacing exception (adjacent targets with at least 24px between their centres). Do not change the dense look first; measure which controls actually sit at `xs`/`sm` in dense pages.

Coarse pointers: dense and mac heights are all far below the 44px touch guidance (Apple) and 48dp (Material); `pointer: coarse` has only the 16px font rule. A `@media (pointer: coarse)` block that sets `--k-density: 1.25` would give touch devices a real size step.

### Text size and contrast

Contrast ratios (computed from the hex values, WCAG formula): `--k-muted` #526071 on #fff 6.42; `--k-faint` #57657a on #fff 5.92, on `--k-sunken` #eef1f5 5.22; dark `--k-faint` #8496ae on `--k-surface` #121620 5.99; dark `--k-muted` 7.05. All pass AA (4.5) at any size. Density does not change colour, so ratios are unchanged. What density changes is **size**: dense `--k-fs-xs` is 10px and, on a mac root, 8.75px; the `.k-label` uppercase text is at that step. Small text passes the ratio but fails legibility; there is no WCAG minimum font size, but 10px caps at weight 650 with 0.05em tracking is the floor. Proposal: a floor of `max(.6875rem, ...)` (11px) on `--k-fs-xs` and `--k-fs-sm` in every density, which costs 1px on the dense label and nothing elsewhere.

Dense `.k-table th` uses `--k-fs-md` (12px, weight 600) on `--k-thead-bg`, a mix of 7% accent into `--k-soft`; not measured here, check it with the real accent.

## 6. Recommendation

1. Add the 24px floors to `--k-h-xs` and `--k-h-sm` (dense and mac). One-line change each, fixes every failing row above.
2. Introduce `--k-density` and derive `--k-s-*`, `--k-fs-*`, `--k-h-*` from it (section 4). Dense becomes `--k-density: .8`; the dense `tokens.css` shrinks by about 20 lines.
3. Fold mac into the same factor for spacing; keep its root font-size.
4. Add `clamp()` only to `--k-fs-xl..3xl` if narrow browser tabs matter; skip it for desktop hosts.
5. Add a coarse-pointer density step.

Each is reversible and testable by a computed-style check on one control per size. Steps 2 and 3 change every skin that overrides these tokens (`geo`, `ink`, `soft`, `wire` were not audited here), so check them before the change.
