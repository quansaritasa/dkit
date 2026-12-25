# Control spec: one file per control, everything else generated

Status: **design, not built**. Pilot on one control (`combobox`) before writing the rest.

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

One spec file per control, `web/spec/<control>.kit.json`, is the single source of truth. Docs,
types, tests, lint rules and agent context are generated from it, so they cannot drift.

JSON, not YAML: Go and JS both parse it with the standard library, so no new dependency.

## Schema

```json
{
  "control": "combobox",
  "builder": "kit.combobox(opts)",
  "anatomy": [
    { "part": "k-combobox",       "role": "combobox", "required": true },
    { "part": "k-combobox-input", "in": "k-combobox", "order": 1 },
    { "part": "k-menu",           "role": "listbox",  "order": 2, "portal": true }
  ],
  "props":   { "items": "T[]", "value": "T | null", "placeholder": "string" },
  "states":  { "data-open": "menu shown", "aria-disabled": "no input" },
  "events":  { "change": { "detail": "{ value: T }", "bubbles": true } },
  "keys":    { "ArrowDown": "open / next", "Enter": "pick", "Escape": "close" },
  "tokens":  ["--k-h-sm", "--k-r-md", "--k-accent"],
  "examples": [{ "title": "Basic", "html": "<div data-k=\"combobox\"></div>" }]
}
```

The values above are illustrative; the pilot reads the real parts from the `combobox` code.

| Field | Meaning |
|---|---|
| `control` | name; the CSS class is `k-<control>` |
| `builder` | JS builder signature, if the control has one |
| `anatomy` | parts: class, ARIA role, parent (`in`), order among siblings, `required`, `portal` (rendered outside the root) |
| `props` | builder options and their types |
| `states` | `data-*` / `aria-*` attributes the control sets or reads, and what each means |
| `events` | DOM events fired: `detail` shape, whether they bubble |
| `keys` | keyboard map: key → action |
| `tokens` | CSS variables the control reads, so skins know what to override |
| `examples` | HTML snippets; the gallery renders them and lint checks them |

## Generated from the spec

| Output | How | Gain |
|---|---|---|
| **Living docs** (gallery page) | reads every spec and renders each control with knobs for every prop, state, skin and theme, a live event log and the key map | reading the doc is running the control; changing a knob shows the code |
| `kit.d.ts` | codegen | types always match the spec |
| `docs/reference.md` control section | codegen | no hand-written reference |
| **Conformance tests** | one shared test reads each spec and checks parts and order, ARIA roles, keys and events against the running control | a new control gets tests for free |
| `dkit lint page.html` | checks a page's markup against each control's anatomy | wrong order or a missing part is reported before running |
| Agent context | agents read the spec instead of the source | first edit is right |
| **Port spec** | `ui-map.json` from `port-app.md` points at these specs | porting to GPUI, Rune or native UI means translating specs |

## Layout language: plain HTML

No new DSL. Layout stays in static HTML with `k-*` classes, so the owner can edit it directly. The
spec's `anatomy` (`in`, `order`, `required`) defines which parents and sibling order are valid, and
`dkit lint` enforces it. Users write HTML; lint tells them what is wrong.

## Change flow

```
edit combobox.kit.json  →  gallery updates on reload
                         →  kit.d.ts and reference.md regenerate
                         →  conformance test fails until the code catches up
```

One edit, one place; docs cannot go stale.

## Plan

1. **Pilot `combobox`**: write its spec from the current code and tests, the conformance test, and
   a gallery page that renders from the spec. Settle the schema.
2. Codegen for `kit.d.ts` and the reference section; diff against today's hand-written files to
   prove nothing is lost.
3. `dkit lint` over the gallery and templates.
4. Remaining ~40 controls: an agent drafts each spec from the code and tests; the conformance test
   confirms it.

## Risks

- Writing ~40 specs is the bulk of the work; the schema must be settled on the pilot first or every
  spec gets rewritten.
- Some behaviour (drag, virtual scroll, IME) does not fit a key map; the spec links to the existing
  Python test for those instead of describing them.
