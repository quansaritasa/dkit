# Control spec: one proven contract per control

Status: **all 79 contracts are written and tested.** Not built yet: generated types and docs, `dkit lint`, the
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

The 15-file limit in `north-star.md` counts spec files too, and three layers pass it, so they have
subfolders. `css/` is grouped by the control's CSS file (`web/spec/css/display/badge.kit.json`), `controls/`
moves controls that hold a value into `input/`, and `widgets/` has `date/` and `dialogs/`. The full
split is in **Control list** below.

**Specs ship with the kit**, in the npm package (`@quansaritasa/dkit/spec/*`) and the Go embed, so apps, lint
and agents outside this repo can read them.

## Control list

79 controls, counted from the kit's CSS and JS on 2026-12-25. Folders are under `web/spec/`. Names are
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
| `widgets/` | 13 | `chart`, `chat`, `dropzone`, `dtree`, `hud`, `reply`, `set`, `sidebar`, `spark`, `split`, `tree`, `vtable`, `win` |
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
| `control` | name; the CSS class is `k-<control>` |
| `source` | who writes the markup: `html` (the page), `builder` (JS) or `both`. Examples are `html`, `js` or both to match |
| `about` | what it is and when to use it, in a sentence or two |
| `functions` | its JS functions, main one first: `name`, `ts` (word for word from `kit.d.ts`), `doc` |
| `types` | the exported types it needs, word for word from `kit.d.ts` |
| `uses` | controls it is built from; their specs hold the details |
| `anatomy` | parts, see below; the first is the root |
| `intents` | the class that takes `-primary`, `-success`, `-warn`, `-danger`, `-info` and `-neutral` |
| `variants` | other modifier classes and what each does; a trailing `-` means the app picks the end |
| `props` | options of the main function: `default`, `doc` |
| `methods` | methods on the returned element |
| `attrs` | per part: attributes the page author sets |
| `states` | per part: attributes and pseudo-classes that show state |
| `events` | DOM events: part (`on`), `detail` type (`null` for none), `bubbles`, `doc` |
| `keys` | per part with focus, or `document`: key → action, in Playwright's key names |
| `tokens` | the control's own CSS variables. Shared ones in `tokens.css` are left out |
| `examples` | `title` with `html`, or `js`: an expression that sees `kit` and `box`, the element it is shown in |
| `checks` | what the browser test does with an example, see below |
| `testedBy` | other tests of this control |
| `gaps` | known problems. A part or state named here may stay unproven |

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
| `doc` | anything a reader would miss |

A check has a `title`, `example` (index, default 0), `steps`, and `expect` or `fires`:

- **Steps:** `["press", selector or null, key]`, `["click", selector]`, also `dblclick`, `hover`, `focus` and `wait`;
  `["fill", selector, text]`, `["drag", selector, dx, dy]`, `["resize", selector, width]`, `["eval", selector, js]`.
- **expect:** `selector` → how many match; `selector@attr` → the attribute; `selector@.prop` → the property.
- **fires:** the `event`, and its `detail` when it matters.

## How it is proven

| Check | Catches |
|---|---|
| `python tests/speclib.py check` | a class, token, option, default or styled state that is in the code but not in the spec, or the reverse; a class in no spec |
| `tests/spec_conformance_test.py` | wrong role, parent, order or count; a key, state, part or event the control does not show in the browser |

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

- Option meanings and `doc` texts are checked by people only. Defaults are checked when they are written in the
  function's signature.
- Screen readers, touch, IME and skins are not covered; the tests in `testedBy` cover some of that.
