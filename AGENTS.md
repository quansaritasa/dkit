# Rules for dkit

## CSS units

Applies to `web/css/*`, `web/reply/*.css`, `templates/*/web/*.css` and any new kit CSS. Not to `web/md/*`, `web/inspector/*`, `web/color/*`, or `web/qr/*`, which are vendored: fix upstream and re-vendor, never edit here.

| Use | Unit | Rule |
|---|---|---|
| Type, spacing, radius, control heights, component sizes | `rem` | Through tokens: `--k-fs-*`, `--k-s-*`, `--k-r-*`, `--k-h-*`. Never a raw `px` for these. |
| Icons, spinners, anything sized to its own text | `em` | Scales with the element's font size. |
| Hairlines: 1-2px borders and outlines, focus rings, box-shadows | `px` | Must stay crisp, so never rem. |
| Size floors: `--k-h-xs` / `--k-h-sm` (`max(24px, …)`), tight text padding (`max(4px, var(--k-s-1))`) | `px` inside `max()` | The floor must not shrink with a smaller root font (mac 87.5%) or low density: 24px is WCAG 2.5.8's CSS-pixel target size. The scaled value stays rem. |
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

## Hard decisions (do not revisit)

| Topic | Decision |
|---|---|
| Stack | Plain CSS + ES modules. No framework, no build step, no runtime dependency in `web/`. |
| Contract | Page ↔ host only through `call(method, argsJSON) → resultJSON \| error` and `emit(event, data)`. Every host implements the same contract. |
| Markup | UI layout is static HTML with `k-*` classes. JS fills content and wires handlers; it builds structure only in builders (`kit.<control>()`). |
| Skins | A skin is `[data-skin="<name>"]` in `web/css/skin-<name>*.css`, built on `--k-*` tokens. An app's own look is a skin, never app-local CSS outside skin files. |
| Control specs | JSON, parsed with the standard library in Go and JS. Docs and the control sections of `kit.d.ts` and `docs/reference.md` are generated from specs once a control has one; never hand-edit the generated parts. |
| Vendored code | `web/md`, `web/inspector`, `web/color`, `web/qr` are fixed upstream and re-vendored, never edited here. |
| Cloning | `port-app` is for the owner's apps or apps whose licence allows it. A default skin is built from tokens; logos, licensed fonts and trademarks are not copied. |

## Code rules

- **A code file stays at or under 200 lines** (`.go`, `.js`, `.css`, `.py`). Split before it grows past.
- Before any UI or behaviour change, read `docs/ui-principles.md` and `docs/behavior-principles.md`.
- Every control works in every skin, theme and OS, with WAI-ARIA, keyboard and touch (`ui-control`).
- Hosts mirror each other: a route or event added to one host is added to all, with tests.
- Validate input at trust boundaries (dev server token and origin checks, paths from the page).
- No unrequested abstractions. Reuse before writing. Delete before adding.

## Folder and file rules

Structure is grouped, never flat: a reader finds code by meaning, from the folder name down.

| Rule | Detail |
|---|---|
| Layer, then feature | Top level by layer (`web/css`, `web/js/base`, `web/js/controls`, `web/js/services`, `web/js/widgets`, `web/spec/<layer>`, `go/<package>`, `hosts/<host>`, `templates/<host>`, `packages/<name>`). Inside a layer, by feature. |
| **15 files max** per folder | At most 15 source files, control specs included, directly in one folder. Go `_test.go` files sit next to their code and do not count. Past 15, group by feature into subfolders. |
| Feature folder at 3 files | A feature with 3+ files (code, CSS, parts) gets its own folder named after it, as `widgets/chart/`, `widgets/vtable/` do. 1–2 files stay as flat files in the layer. |
| One name per feature | A feature keeps one name across layers: `widgets/tree/`, `css/tree.css` (or `css/tree/`), `tests/widgets/tree/tree_test.py`, `web/spec/widgets/nav/tree.kit.json`. |
| Skins in one folder each | `web/css/skins/<name>/` holds `tokens.css`, `ctl.css` and any extra parts of that skin. A new skin never adds files to `web/css` itself. |
| Tests mirror source | `tests/<layer>/<feature>_test.py` mirrors `web/js/<layer>/`; skin tests go in `tests/skins/`; shared helpers (`kitpage.py`, `skincss.py`) in `tests/lib/`. Go tests stay next to their code. |
| Go packages by concern | Split a package that passes 15 source files into sub-packages by concern (as `go/filelist` is). Platform files keep the `_darwin` / `_windows` / `_other` suffix inside the package that owns the feature. |
| Lowercase, plural collections | Folder names are lowercase; a folder of many alike things is plural (`controls`, `skins`, `widgets`); a feature folder is singular (`chart`, `vtable`). |
| README per area | Each layer folder has a `README.md`: one line on what belongs there and one line per subfolder. |
| Root stays small | The repo root holds only top-level docs (`README`, `AGENTS`, `north-star`, `port-app`, `control-spec`, `growth`, `CHANGELOG`…) and build files. No code at the root. |
| Moves keep paths working | Files hosts load directly (`web/kit.css`, `web/kit.js`, `kit.d.ts`, packages, Go import paths) never move. Internal files move freely, with every import and doc reference updated in the same commit. |

Folders over the limit today (2027-01-01):

| Folder | Source files | Plan |
|---|---|---|
| `go/kitwails/` | 20 | sub-packages by concern (window, native dialogs, file ops, pdf); moves exported API, so it waits for the owner |

## Definition of done (every task)

- The behaviour works in the gallery (`make gallery`) or, for host logic, through a host test.
- `make test` passes (it runs only what changed, via dimpact, and falls back to the full suite itself). Before a PR or merge run `make test-full` once; never run it unasked.
- No code file over 200 lines.
- `README.md`, `docs/reference.md` and any control spec still match what the code does.
- Each decision that passes the log test below is logged: a line in `docs/decisions.md`, or an ADR in `docs/adr/`.

## Logging decisions

A decision is a real fork: two or more options that all fit the rules. Ask one question, then route.

**The test: would the owner, reading the diff, ask "why this and not that?"** No → do not log. Yes → log it.

Do **not** log:

- What a rule already settled (AGENTS.md, `north-star.md`, the principles docs). The rule is the record.
- What the code or a comment already says plainly, and nobody would argue with.
- Task mechanics: branches, commit splits, test runs, retries. They go in the commit message or `changelog.md`.

**Do** log, one line in `docs/decisions.md`, when any of these is true:

- Another sensible developer would have picked differently.
- It drops, skips or postpones something a user might expect (no `expandAll`, pinned rows read-only).
- It breaks a convention, the plan, or what a similar library does.

**Write an ADR** in `docs/adr/` instead when it is also hard to undo **and** reaches past one control: a public contract or name, a data format, a folder or layer rule, a host or backend choice, or a change to a hard decision. A hard decision changes only with the owner's yes, so its ADR records that yes.

Budget: a typical task logs 0-3 lines. More means the test is being skipped.

