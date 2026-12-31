# Layout primitives audit

Research only. No CSS or behaviour changed. Sources: `web/css/*.css` (layout.css, display.css, lists.css, nav.css, form.css, controls.css, overlay.css, toolbar.css), `web/js/**` sizing code, `templates/*/web/*.html`.

Primitives compared:

- Every Layout: Box, Stack, Center, Cluster, Sidebar, Switcher, Cover, Grid, Frame, Reel, Imposter, Icon.
- Braid: Box, Stack, Inline, Columns, Tiles.

## What dkit already has

| Primitive | dkit class | Notes |
|---|---|---|
| Stack | `.k-stack` + `.k-gap-N` | flex column, `gap` from `--k-gap`. Matches Every Layout / Braid Stack. |
| Cluster / Inline | `.k-row` + `.k-wrap` | `.k-row` is nowrap by default, so it is a Braid Inline only with `.k-wrap`. |
| Box | `.k-pad-sm/-/-lg/-xl`, `.k-card-body` | Padding only. No border or background variant. |
| Grid | `.k-grid` + `.k-cols-2/3/4/auto` | `.k-cols-auto` is the RAM pattern (`auto-fill, minmax`). Braid Tiles equivalent. |
| Sidebar | `.k-split` (`data-side`) | Resizable and collapsible. Richer than Every Layout Sidebar, but not wrap-aware. |
| Center | `.k-center` | Centers content in a flex parent (justify + align). No `max-inline-size` intrinsic centering. |
| Reel | `.k-toolbar`, `.k-tabs`, `.k-seg` (segscroll) | Horizontal scroll strips, each with its own overflow CSS. |
| Imposter | `.k-drawer-panel`, `.k-dialog`, `.k-popover`, `.k-toasts`, `.k-indicator-item` | Each positions itself separately. |
| Icon | `.k-icon` | Present. |
| Frame | none | See missing primitives. |
| Cover | `.k-screen` (partly) | Full-height column. No centered-child rule. |
| Switcher | none | Only `@media` collapse of `.k-cols-N`. |

## Component to primitive map

| Component | Implements today | Should use |
|---|---|---|
| `.k-screen` | Cover (column, 100dvh) | Cover with `.k-fill` main. Fine. |
| `.k-shell`, `.k-shell-page` | Sidebar (flex row) | Sidebar primitive. `.k-shell` duplicates `.k-row` minus `align-items`. |
| `.k-sidebar`, `.k-sidebar-head`, `.k-sidebar-brand/-account` | Box + Stack / Cluster | Stack for the column, Cluster for brand rows. |
| `.k-sidenav`, `.k-sidenav-sub` | Stack (gap 0) | Stack. |
| `.k-sidenav-item`, `.k-menu-item`, `.k-list-item`, `.k-tree-item`, `.k-task` | Cluster (icon + label) | One shared "row with icon + label" Cluster. |
| `.k-navbar`, `.k-navbar-end`, `.k-navbar-brand` | Cluster with auto margin spacer | Cluster; `.k-end` already does the spacer. |
| `.k-split`, `.k-split-grip` | Sidebar + Imposter (grip) | Keep. Add Sidebar-style wrap (see below). |
| `.k-card`, `.k-card-head/-body/-foot` | Box + Cluster (head, foot) | Box for the body, Cluster for head and foot. |
| `.k-stat` | Stack | Stack. |
| `.k-grid`, `.k-cols-*` | Grid / Tiles | Fine. Prefer `.k-cols-auto` over fixed N. |
| `.k-form`, `.k-form-h`, `.k-field` | Stack, Grid (label + control) | Stack for `.k-field`. `.k-form-h` is a 2-col grid. |
| `.k-group` (fieldset) | Box + Stack | Box. |
| `.k-input-group`, `.k-join` | Cluster with joined edges | One shared "join" rule (duplicate). |
| `.k-toolbar` | Reel (nowrap, scroll-x) | Reel. |
| `.k-tabs`, `.k-seg` | Reel | Reel. |
| `.k-steps`, `.k-tasks`, `.k-breadcrumbs` | Cluster / Stack | Cluster, Stack. |
| `.k-vtable-head/-row` | Grid (`--k-vtable-cols`) | Grid. Stays. |
| `.k-table-wrap` | Frame-like scroll box | Reel (both axes). |
| `.k-dialog`, `.k-dialog-foot` | Imposter + Box, Cluster foot | Imposter. Foot duplicates `.k-card-foot`. |
| `.k-drawer`, `.k-drawer-panel/-body/-foot` | Imposter + Stack; foot is Cluster | Imposter. |
| `.k-popover`, `.k-menu`, `.k-float` | Imposter (JS placed) | Imposter via anchor positioning later. |
| `.k-toasts` | Imposter + Stack | Imposter. |
| `.k-empty` | Cover / Center | Center. |
| `.k-avatar`, `.k-avatar-group` | Frame-ish circle; overlap via negative margin | Frame. |
| `.k-dropzone`, `.k-dropzone-thumb` | Center, Frame | Center, Frame. |
| `.k-timeline`, `.k-bubble`, `.k-chat` | Stack / Cluster | Stack. |
| `.k-filter-row` | Grid row | Grid. |
| `.k-shortcuts-row` | Flex row (`display: flex`, overlay.css:70) | Keep flex. |
| Templates (wails gallery only) | `.k-screen > .k-shell > .k-sidebar + Stack`, `.k-row`, `.k-stack k-gap-0` | Already primitive-based. The electron, tauri and vite-react templates use no shell classes (bare page; see app-shell-layouts.md). |
| JS widgets (`tree`, `vtable`, `chart`, `chatbox`, `tabbar`, `tiles`, `hud`, `window`) | Own CSS plus JS measuring | Frame / Reel / Imposter where CSS can do it. |

## Duplicated layout CSS

- Icon + label rows. `display: flex; align-items: center; gap` is spelled out in `.k-sidenav-item`, `.k-list-item`, `.k-menu-item`, `.k-card-head`, `.k-navbar-brand`, `.k-navbar-end`, `.k-sidebar-head`, `.k-sidebar-brand/-account`, `.k-divider`, `.k-drawer-foot`, `.k-tree-item`, `.k-task`. `.k-row` already does this. A `:where(.k-row, ...)` group, or the elements carrying `.k-row`, would drop about a dozen declarations.
- Right-aligned footers. `.k-card-foot`, `.k-dialog-foot`, `.k-popover-foot`, `.k-drawer-foot` all repeat `flex; justify-content: flex-end; gap; padding`. One Cluster-end rule.
- Joined groups. `.k-join` (layout.css) and `.k-input-group` (controls.css) are the same pattern (negative margin, first/last radius). `.k-input-group` adds `!important`. Merge into one rule using `border-start-start-radius` etc. so RTL works.
- Column stacks. `.k-sidenav`, `.k-sidenav-sub`, `.k-sidebar`, `.k-sidebar-text`, `.k-stat`, `.k-field` each write `flex-direction: column; gap`. `.k-stack` covers them.
- Scroll strips. `.k-toolbar`, `.k-tabs` and `.k-seg` repeat `overflow-x: auto; overscroll-behavior-x: contain; scrollbar-width: none` plus a `::-webkit-scrollbar` hide. One `.k-reel` rule.
- Drawer sides. Eight near-identical `.k-drawer-{left,right,top,bottom}` rules. Logical properties (`inset-inline-start`, `inset-block-start`) would halve them and fix RTL.
- Mobile collapse. `.k-split` and `.k-cols-*` collapse at `56.25em`; `.k-form-h`, `.k-filter-row`, `.k-dialog` at `40em`. Two breakpoints; the 40em rule is in four files (form, filter, overlay, window).
- Grip handles. `.k-split-grip`, `.k-sidebar-grip`, `.k-drawer-grip` repeat the invisible-hit-area plus accent-line pattern.

## Missing primitives worth adding

1. **Switcher** (`.k-switch-row`): flex-wrap with `flex-basis: calc((var(--k-measure) - 100%) * 999)`. Flips from row to column without a media query. Replaces the `.k-cols-N` collapse for small grids.
2. **Frame** (`.k-frame`): `aspect-ratio` plus `object-fit: cover`. Needed by `.k-avatar`, `.k-dropzone-thumb`, chart and image tiles.
3. **Reel** (`.k-reel`): the shared scroll strip above, plus optional snap.
4. **Cover**: `.k-screen` plus a `.k-cover-main` that centers one child. Needed for login and empty app screens.
5. **Center, intrinsic** (`.k-measure`): `max-inline-size: var(--k-measure); margin-inline: auto; padding-inline: gutter`. `.k-center` today only aligns flex children, so the name is misleading.
6. **Imposter** (`.k-imposter`): `position: absolute; inset-block-start: 50%; inset-inline-start: 50%; translate: -50% -50%`, with a `fixed` variant. Dialogs, empty states and toasts could share it.
7. **Box variants**: `.k-box` with `--k-box-pad`, `.k-box-bordered`. Today the padding classes are named by size only.
8. **Gap on `.k-wrap` rows**: `.k-row.k-wrap` is a Cluster. Name it `.k-cluster` as an alias for discoverability from Every Layout docs.
9. **Braid mapping**: `Inline` = `.k-row.k-wrap`, `Columns` = `.k-split` or `.k-cols-N`, `Tiles` = `.k-cols-auto`. Document the mapping; no new class needed.

## Spacing that uses margins instead of gap or tokens

Margin used to space siblings, where `gap` on the parent would do:

- `.k-field > .k-field-label { margin-bottom }` and `.k-field > .k-field-hint/-error { margin-top }` (controls.css:188-189). `.k-field` is a flex column; a `gap` replaces both.
- `.k-field > .k-choice + .k-choice { margin-top }` (controls.css:189). Same fix.
- `.k-divider { margin: var(--k-s-2) 0 }` and `.k-divider-vertical { margin: 0 var(--k-s-2) }` (layout.css:136).
- `.k-sidenav-caption { margin-top }`, `.k-sidenav-sub { margin-block }` (layout.css:59-62). Sidenav is a flex column with `gap: var(--k-s-0)`.
- `.k-menu-head`, `.k-menu-sep` margins (overlay.css:19-22), `.k-shortcuts-group { margin-top }` (overlay.css:69). `.k-dialog-foot` / `.k-popover-foot` have no margin.
- `.k-accordion + .k-accordion { margin-top }` (lists.css:38).
- `.k-step::after` margin (nav.css:47), `.k-breadcrumbs > li + li::before { margin-right }` (nav.css:67), `.k-req { margin-left }` (controls.css:191), `.k-chip-remove { margin-left }` (display.css:28).

Physical (`left`/`right`) margins that break RTL; use `margin-inline-*`:

- `margin-left: auto` in lists.css:41, 57; overlay.css:10, 15, 16, 18, 103; toolbar.css:14.
- `margin-right: var(--k-s-3)` controls.css:168; nav.css:67.
- `margin-left: -1px` in `.k-join`, `.k-input-group`, overlap in `.k-avatar-group` (display.css:54).

Off-token values:

- `.k-sidenav-sub` uses `calc(var(--k-s-3) + .59rem)` and `.59rem`. This is tied to the 1.18rem icon box; a `--k-icon-box` token would make it explicit.
- `.k-palette` (overlay.css:77) and `.k-folderpicker` (overlay.css:113) use `12dvh`. `.k-drawer-grip` uses `.25rem` instead of `--k-s-1`.
- `margin: -1px` in base.css:37 (`.k-sr-only`). Intentional.
- `.k-pad-lg { padding: var(--k-s-4) var(--k-s-4) }` repeats one value; same in `.k-card-body`.

## Where newer CSS replaces media queries or JS

| Feature | Where | Replaces |
|---|---|---|
| Container queries (`container-type: inline-size`) | A wrapper or parent of `.k-cols-*`, `.k-split`, `.k-form-h` (e.g. `.k-shell` or a new wrapper); the query styles the descendants | Viewport `@media (max-width: 56.25em)` and `40em`. A size container cannot restyle itself (layout.css:151-153, form.css:10-13 set the columns on the element itself), so the container must be a parent. Components inside a narrow split or drawer then collapse by their own width, not the window. See app-shell-layouts.md. |
| Container query units (`cqi`) | `.k-sidebar`, `.k-stat-value` | Fixed rem widths and size steps. |
| `clamp()` | `.k-screen` padding, `.k-card-body`, `--k-fs-*` headings, `.k-dialog` width, `.k-drawer-panel` width (`min(w, 90vw)` becomes `clamp`) | The `.k-screen` mobile padding override. |
| `:has()` | Already used for `.k-table-wrap:has(.k-table-sticky)`, rating, field error. Extend to `.k-card:has(.k-card-head)` for body radius, `.k-sidebar:has([data-collapsed])` | JS toggles on the table wrapper, state classes. |
| Subgrid | `.k-form-h` rows (label and control align across fields), `.k-list-item` / `.k-set-line` rows (see grid-page-shells.md #9). Not `.k-vtable` (rows are absolute in a non-grid sizer, display.css:98-100; grid-page-shells.md #13) and not `.k-shortcuts-row` (flex) | Per-row `grid-template-columns`. |
| `flex-basis` switcher trick | `.k-split` wrap and small `.k-cols-N` grids | `@media` collapse. |
| Anchor positioning (`position-anchor`, `position-area`) | `.k-popover`, `.k-menu`, tooltip | `float.js`, `popover.js` `place()`, `tooltip.js` `getBoundingClientRect` and `innerWidth` clamps. |
| `field-sizing`, `scrollbar-gutter`, scroll-driven `animation-timeline` | inputs, `.k-table-wrap` sticky | JS measuring in `segscroll.js` (edge fades from `scrollWidth - clientWidth`) could use scroll-driven animations or `mask` plus `animation-timeline: scroll()`. |
| `ResizeObserver` and measuring | `hud.js`, `split.js` (clamp main width), `sidebar.js` (resize bounds), `tree` / `vtable` (virtualization, must stay JS) | `split.js` min-main clamp already has a CSS twin in `--k-split-w`; the JS clamp during drag could read `--k-split-main` only. Virtual lists need JS and are out of scope. |

## Suggested order (if the owner wants a follow-up)

1. Add `.k-reel` and `.k-frame`, then route toolbar, tabs, seg and avatar to them. Low risk, pure dedupe.
2. Replace physical `margin-left/right` with logical equivalents. Fixes RTL (goal 4).
3. Merge `.k-join` and `.k-input-group`; merge the four footer rules.
4. Add container queries to `.k-cols-*`, `.k-split` and `.k-form-h`, keeping the `@media` rules as fallback for one release.
5. Move field and menu spacing to `gap`.
