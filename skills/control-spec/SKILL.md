---
name: control-spec
description: Write or update the contract (spec) of a dkit control in web/spec, and prove it against the running control. Use when a control is added, changed, renamed or reviewed, when spec_conformance_test fails, or when the user says "control-spec", "contract" or "spec for <control>".
---

# control-spec: one proven contract per control

Goal: `web/spec/<layer>/<control>.kit.json` says exactly what the control does today, and a browser test proves it.
The format is in `control-spec.md`. Good models: `controls/tabs` (html), `controls/input/combobox` (builder), `controls/btn` (both).

## Steps
Python is `.local/venv/Scripts/python.exe` on Windows (`python3` elsewhere, with Playwright). Run from the repo root.

1. **Draft the facts:** `python tests/speclib.py draft <control>` lists its classes, tokens, CSS attributes, JS files, tests and types. Then read those JS and CSS files in full. Never write a spec from memory or from `docs/reference.md`.
2. **Pick the folder** from the Control list in `control-spec.md`. A new control also gets a row there; 15 specs per folder at most.
3. **Write the file** with the rules below. Leave out empty fields.
4. **Format and check:** `python tests/speclib.py fmt <control>`, then `python tests/speclib.py check`. Always check without a name before finishing: only the full check sees a class claimed twice or by nobody.
5. **Prove it:** `cd tests && python -m unittest spec_conformance_test.Conformance.test_<control>`.
6. **When they disagree, find out which is wrong.** A spec mistake: fix the spec. A control bug: fix the control when small and safe, with a behaviour test; else add a line to `gaps` and tell the owner. Never weaken a check just to pass.
7. **Finish:** run the whole `spec_conformance_test` (about 30 s), since other specs use this one. Then update this skill, see the last section.

## Rules for each field
- **functions, types:** copy `ts` word for word from `web/kit.d.ts`. The first function's options must equal `props`.
- **anatomy:** the first part is the root. Give `in`, `role`, `order`, `many` and `required` only when they are always true. `when` is a short phrase for people.
- **A part of another control** gets `from`, and that control goes in `uses`. `uses` means "built from", not "seen together in an example".
- **Shared helpers** (`k-truncate`, `k-row`, `k-icon`) are not parts. They are in `HELPERS` in `speclib.py`.
- **intents:** the class prefix that takes `-primary` to `-neutral`. Do not list the six in `variants`.
- **A class whose end the app picks** (`k-dtree-f-<key>`) goes in `variants` with a trailing `-`.
- **states** are set by the control or show how it is now; **attrs** are inputs the page author sets.
- **keys:** Playwright names (`Space`, `Control+a`, `ControlOrMeta+k`), under the part that has focus, or `document` when it works from anywhere.
- **props:** options read in another file (`tree-row.js` for `tree`) are not checked, so read those too. Give `default` only for a value in the code. `opts.x !== false` means the default is `true`.
- **tokens:** only the control's own. Colours and sizes from `tokens.css` are shared and left out.
- **doc text:** plain, short, says what the user gets.

- **variants:** every one must do something. An unused or unstyled name is a bug in the kit: use the documented style instead. A class that is only a hook for pages and tests starts its text with `marker: `.

## Rules for examples and checks
- Every part, state, key and event must appear in an example or a check. Add the cheapest one that shows it: an "off" or "invalid" example covers several states at once.
- An example that opens something must open it itself, or the required root is missing: `(box.append(x), x.click())`.
- Something that arrives later (loaded rows, a tip, an open drawer) needs a `wait` step first.
- `click` waits for the element to be enabled. To prove a control is off, use `press`.
- A state only JS can set uses `eval`; one that needs a new size uses `resize`; one that exists while dragging uses `drag`.
- A backend is faked in the example: `kit.setTransport({ name: "spec", call: async () => (...) })`, or the `backend` option.
- Check the result, not that a key was pressed: the new value, the focused element, the closed popup.
- Expect a change: a check that already passes before its steps proves nothing.
- A part no input can produce is dead code: remove it from the kit. Something only a test cannot reach goes in `gaps`, with the exact class or attribute name; the test then excuses it.

## Traps already hit
- The skill list loads when a session starts. If `/control-spec` is unknown, read this file and follow it.
- A native event such as `toggle` on `details` fires a task later. `fires` waits for it.
- `k-split` hides its grip under 56.25em, so the test page is 1100 px wide.
- A popup's rows are `option` in a listbox and `menuitem` in a menu. `role` takes a list when both are right.
- One class can serve two controls (`k-popover` in `datepicker`). One spec owns it, the others use `from`.
- One name can mean two things: `set` is `kit.settings`, `dtree` is `kit.decisiontree`, and `accordion` is a `details`.

## Make the next run better
After every run, before you report:
1. For each failure you had to think about, ask whether `speclib.py` or the conformance test could have caught it or named it better. If so, change the tool: a check beats a rule.
2. If it cannot be checked, add one line above, under the section it belongs to. Merge it with a line that says nearly the same; delete a line a tool now enforces.
3. When a tool changed, rerun every spec. When the format changed, update `control-spec.md` too.
4. No new lesson: change nothing. Keep this file under 100 lines.
