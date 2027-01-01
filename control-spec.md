# Control spec: one proven contract per control

Status: **all 80 contracts are written and tested.** Not built yet: generated types and docs, `dkit lint`, the
gallery page. Write or change a contract with the `control-spec` skill.

## Problem

A control's contract lives in three places that drift apart:

| Place | Holds | Missing |
|---|---|---|
| `web/kit.d.ts` | argument types | parts, order, states, keyboard, ARIA |
| `docs/reference.md` | one long line per control | hard to read, written by hand, goes stale |
| `tests/*_test.py` | behaviour | nobody reads tests as documentation |

Users cannot see at a glance which parts a control has, in what order, which states and events it
exposes, or which keys it handles. That slows reading, changing and porting.

## Idea

One spec file per control, `web/spec/<layer>/<control>.kit.json`, states the control's whole contract, and
tests prove it against the code. Later, docs, types and lint rules are generated from it.

JSON, not YAML: Go and JS both parse it with the standard library, so no new dependency.

## Where specs live

Specs are grouped by the layer that holds the control's code:

| Folder | Holds | Examples |
|---|---|---|
| `web/spec/css/` | controls with no JS module of their own; a small helper in `web/js/base/` does not count | `badge`, `card` |
| `web/spec/controls/` | code in `web/js/controls/`, including `delegated.js` | `combobox`, `menu`, `tabs` |
| `web/spec/services/` | code in `web/js/services/` | `dialog`, `toast` |
| `web/spec/widgets/` | code in `web/js/widgets/`, plus the `web/reply` pack | `tree`, `vtable` |

The 15-file limit in `AGENTS.md` counts spec files too, and three layers pass it, so they have
subfolders. `css/` is grouped by the control's CSS file (`web/spec/css/display/badge.kit.json`), `controls/`
moves controls that hold a value into `input/`, and `widgets/` has `date/` and `dialogs/`. The full
split is in **Control list** below.

**Specs ship with the kit**, in the npm package (`@quansaritasa/dkit/spec/*`) and the Go embed, so apps, lint
and agents outside this repo can read them.

## Control list

80 controls, counted from the kit's CSS and JS on 2026-12-25. Folders are under `web/spec/`. Names are
the CSS class without `k-`; the builder's name can differ (`dtree` is `kit.decisiontree`, `set` is
`kit.settings`).

| Folder | Count | Controls |
|---|---|---|
| `css/controls/` | 8 | `check`, `fab`, `field`, `fieldset`, `input`, `radio`, `switch`, `textarea` |
| `css/display/` | 8 | `badge`, `card`, `chip`, `dot`, `empty`, `log`, `meter`, `status` |
| `css/fx/` | 1 | `skeleton` |
| `css/layout/` | 5 | `divider`, `indicator`, `join`, `navbar`, `sidenav` |
| `css/lists/` | 7 | `accordion`, `fold`, `item`, `kbd`, `list`, `stat`, `timeline` |
| `css/nav/` | 7 | `breadcrumbs`, `dots`, `progress`, `radial`, `spinner`, `steps`, `tasks` |
| `css/overlay/` | 1 | `alert` |
| `controls/` | 10 | `avatar`, `btn`, `bubble`, `drawer`, `menu`, `pagination`, `popover`, `table`, `tabs`, `toolbar` |
| `controls/input/` | 9 | `combobox`, `combochip`, `file`, `filter`, `range`, `rating`, `seg`, `select`, `swap` |
| `services/` | 4 | `dialog`, `shortcuts`, `tip`, `toast` |
| `widgets/` | 15 | `chart`, `chat`, `dropzone`, `dtree`, `hud`, `odometer`, `reply`, `set`, `sidebar`, `spark`, `split`, `tiles`, `tree`, `vtable`, `win` |
| `widgets/date/` | 3 | `calendar`, `datepicker`, `daterange` |
| `widgets/dialogs/` | 3 | `folderpicker`, `palette`, `remote` |

- **Parts and variants have no spec of their own**: `k-step` is in `steps`, `k-btn-danger` is in `btn`,
  and dropdown and context menus are in `menu`.
- **Not controls**: layout and text helpers (`k-row`, `k-gap-*`, `k-muted`, `k-doc`), effects (`k-fx-*`,
  `kit.bounce`), and vendored packs (`md`, `inspector`, `color`, `qr`).

## Schema

Read `web/spec/controls/tabs.kit.json` (written as HTML) and `web/spec/controls/input/combobox.kit.json`
(built by JS) as examples. Empty fields are left out; `speclib.py fmt` sets the order and layout.

| Field | Meaning |
|---|---|
| `format` | version of this format, now 1. A change that breaks readers raises it |
| `control` | name; the CSS class is `k-<control>` |
| `api` | public JS name of the main function, such as `kit.settings` for `set`. Left out when there is none |
| `level` | `core`: any app can use it. `app`: made for one kind of app or tied to a dkit backend route (`chat`, `folderpicker`, `remote`, `reply`). A core control never uses an app one |
| `source` | who writes the markup: `html` (the page), `builder` (JS) or `both`. Examples are `html`, `js` or both to match |
| `about` | what it is and when to use it, in a sentence or two |
| `functions` | its JS functions, main one first: `name`, `ts` (word for word from `kit.d.ts`), `args` and `returns` (or `type`), `doc` |
| `types` | the exported types it needs: `name`, `ts`, `type` |
| `uses` | controls it is built from; their specs hold the details |
| `anatomy` | parts, see below; the first is the root |
| `intents` | the class that takes `-primary`, `-success`, `-warn`, `-danger`, `-info` and `-neutral` |
| `variants` | other modifier classes and what each does; a trailing `-` means the app picks the end |
| `props` | options of the main function: `type`, `required`, `default`, `doc` |
| `methods` | methods of what the main function returns: `args`, `returns`, `doc` |
| `attrs` | per part: attributes the page author sets, each with a `type`, `values` for an enum, and `doc` |
| `states` | per part: attributes (as in `attrs`) and pseudo-classes (`doc` only) that show state |
| `events` | DOM events: part (`on`), `native` for a browser event, `detail` type (`null` for none), `bubbles`, `doc` |
| `keys` | per part with focus, or `document`: key → action, in Playwright's key names |
| `tokens` | the control's own CSS variables: `doc`. Shared ones in `tokens.css` are left out |
| `examples` | `title` with `html`, or `js`: an expression that sees `kit` and `box`, the element it is shown in |
| `checks` | what the browser test does with an example, see below |
| `testedBy` | other tests of this control |
| `gaps` | known problems. A part or state named here may stay unproven |

The exact shape is `web/spec/control.schema.json` (JSON Schema), which ships with the specs.

**Internal** parts, tokens and examples carry `"internal": true`. The kit needs them, but they may change in any
release: pages, skins and ports must not rely on them. Everything else is a promise.

`api`, `args`, `returns`, `type`, `required` and the list of options and methods come from `kit.d.ts`: `speclib.py fmt`
fills them in, so only `default` and `doc` are written by hand.

### Types

Types are plain JSON, so a reader needs no TypeScript.

| Form | Meaning |
|---|---|
| `"string"`, `"number"`, `"boolean"`, `"null"`, `"any"` | as in JSON |
| `"none"` | no value |
| `"element"`, `"node"`, `"event"`, `"file"` | the platform's own object |
| `"content"` | what can be put inside: a node, text, or a list of those |
| `{"enum": […]}` | one of these values |
| `{"list": T}`, `{"tuple": [T…]}`, `{"map": T}` | many T, a fixed list, values by name |
| `{"union": [T…]}`, `{"all": [T…]}` | one of, all of |
| `{"object": {name: {"type": T, "optional": true}}}` | fields; `others` is the type of any further field, `call` its signature when it can be called |
| `{"function": {"args": […], "returns": T}}`, `{"promise": T}` | a callback, a value that comes later |
| `{"ref": "Name"}` | a type in `types`, here or in a control in `uses` |
| `{"param": "T"}` | whatever type the app uses |
| `{"partial": T}`, `{"omit": T, "keys": […]}` | T with every field optional, T without some fields |

The type of an attribute is `boolean` ("true" or "false"), `flag` (there or not), `enum`, `number`, `id` (of another
element) or `string`.

Anatomy keys:

| Key | Meaning |
|---|---|
| `part`, `with` | a `k-*` class or a plain selector such as `summary`; classes that always come with it |
| `role` | ARIA role, or a list when several are right |
| `in`, `order` | parent part (or a list), and place among its siblings |
| `required`, `many` | must be present; may repeat |
| `when` | when the part is there, as a short phrase |
| `from` | the part belongs to a control in `uses` |
| `portal` | rendered outside the root |
| `internal` | not for pages or ports, see above |
| `doc` | anything a reader would miss |

A check has a `title`, `steps`, and `expect` or `fires`. It mounts an example (`example` is its index, default 0) or a page
of its own (`js` or `html`):

- **Steps:** `["press", selector or null, key]`, `["click", selector]`, also `dblclick`, `hover`, `focus` and `wait`;
  `["fill", selector, text]`, `["drag", selector, dx, dy]`, `["resize", selector, width]`, `["eval", selector, js]`.
- **expect:** `selector` → how many match; `selector@attr` → the attribute; `selector@.prop` → the property.
- **fires:** the `event`, and its `detail` when it matters.

## The API every control shares

A control that holds a value has `.value`, a `change` event with the value in `detail`, and `onChange`. One that is
not a native input also has `disabled`. Words come from `kit.text`. The rules are in `docs/behavior-principles.md`, how to
build and specify them in `skills/control-spec/SKILL.md`, and `speclib.py check` enforces them where it can.

## How it is proven

| Check | Catches |
|---|---|
| `python tests/lib/speclib.py check` | a class, token, option, default or styled state that is in the code but not in the spec, or the reverse; a class in no spec; a value control without `change` and `onChange`; fixed English in a core control |
| `tests/spec/spec_conformance_test.py` | wrong role, parent, order or count; an attribute or event value of the wrong type; a key, state, part or event the control does not show in the browser |
| `tests/spec/spec_proof_test.py` | a check that proves nothing. It breaks one key, option or method at a time, and some check must then fail |

## To generate from the spec (not built)

| Output | How | Gain |
|---|---|---|
| **Living docs** (gallery page) | reads every spec and renders each control with knobs for every prop, state, skin and theme, a live event log and the key map | reading the doc is running the control; changing a knob shows the code |
| `kit.d.ts`, control section | codegen between markers. Transport, theme, store and other non-control types stay hand-written | control types always match the spec |
| `docs/reference.md`, control section | codegen between markers | no hand-written control reference |
| `dkit lint page.html` | checks a page's markup, see below | wrong order or a missing part is reported before running |
| Agent context | agents read the spec instead of the source | first edit is right |
| **Port spec** | `ui-map.json` from `port-app.md` points at these specs | porting to GPUI, Rune or native UI means translating specs |

Generated output is committed, so using the kit still needs no build step. CI runs the generator and
fails if any committed file changes.

## Layout contracts

Layout classes and attributes are not controls, so they have no `.kit.json`. They use the same contract shape in
tables: **part** (class or attribute), **needs** (parent or siblings), **states** (modifiers and attributes), **doc**.
Every `k-*` class and `data-*` attribute in a backticked first column below must exist in `web/css`:
`tests/spec/layout_contract_test.py` fails when one is renamed or removed.

| Part | Needs | Modifiers and attributes | Doc |
|---|---|---|---|
| `k-stack` | none | `k-gap-0` to `k-gap-6`, `k-grow`, `k-fill` | Column. `--k-gap` sets the gap, default `--k-s-2` |
| `k-row` | none | `k-wrap`, `k-between`, `k-center`, `k-top`, `k-end`, `k-gap-*` | Row, items centred. `k-end` pushes itself and later siblings to the end |
| `k-grid` | none | `k-cols-2`, `k-cols-3`, `k-cols-4`, `k-cols-auto`, `--k-col-min` | Grid. `k-cols-auto` fills as many columns as fit |
| `k-split` | two panes | `data-side` (`end`), `data-collapsed`, `data-rail`, `data-pane` (`list`, `detail`), `data-sheet` (`bottom`), `--k-side`, `--k-split-main` | Side pane beside main. `data-pane` picks the shown pane when the split stacks under 52.5rem; with `data-side="end"` the end pane becomes a sheet |
| `k-split-grip` | child of `k-split` | none | Drag handle, added by `kit.split` |
| `k-shell` | `k-sidebar` and a page | `data-nav` (`auto`, `drawer`, `rail`, `full`), `data-mode`, `data-size`, `k-shell-page`, `k-shell-areas` | Sidebar beside a page. `kit.shell()` turns `data-nav` into `data-mode` from the shell's own width |
| `k-screen` | none | `k-screen-grid` | Page frame, full height. See the `screen` spec |
| `k-screen-grid` | on `k-screen` | children `k-area-head`, `k-area-main`, `k-area-foot` | Rows auto, 1fr, auto; main scrolls |
| `k-shell-areas` | on `k-shell` | children `k-area-side`, `k-area-head`, `k-area-main` | One grid: the sidebar spans head and main |
| `k-list-cols` | `k-list` | child `k-list-item` of lead, main, meta | Subgrid: rows share columns |
| `k-form-h` | `k-field` children | none | Subgrid: labels share one column |
| `k-card-align` | `k-card` or `k-stat` children | none | Subgrid: cards in a row share row heights |
| `k-reel` | none | `--k-gap` | Row that scrolls sideways, scrollbar hidden. `k-toolbar`, `k-tabs`, `k-seg` and `k-pagination` are reels already |
| `k-frame` | one `img`, `video` or `canvas` child | `--k-ratio` (default 1) | Fixed-ratio box; the media child fills and crops. `k-avatar` is a frame |


## Layout language: plain HTML

No new DSL. Layout stays in static HTML with `k-*` classes, so the owner can edit it directly. The
spec's `anatomy` defines which parents and sibling order are valid.

`dkit lint` checks only markup the page author writes: controls whose `source` is `html` or `both`.
It skips parts marked `portal`, `when` or `from`, because JS creates those. A `builder` control
written by hand in a page is reported, with its builder call as the fix.

## Change flow

1. Change the control.
2. Run the tests. They fail and name each fact in the contract that is no longer true.
3. Update the contract with the `control-spec` skill, or fix the control if the contract was right.

## Next

1. Codegen for the control sections of `kit.d.ts` and the reference, plus a CI check. Diff against today's
   hand-written files to prove nothing is lost. From then on types are edited in the spec.
2. `dkit lint` over the gallery and templates.
3. A gallery page that renders every spec.

## Limits

- `doc` texts, variants and tokens are checked for existence, not for looks. Defaults are checked when they are written in the
  function's signature.
- Screen readers, touch, IME and skins are not covered; the tests in `testedBy` cover some of that.
