# Behavior design principles

Rules for how dkit controls act (`web/js/*`, `go/kit`). The look is in `docs/ui-principles.md`; the API is in `docs/reference.md`.

## 1. Markup first, JS second
- A control works from its class and attributes alone. kit.js adds behaviour by event delegation (toggle buttons, `.k-tabs`, `.k-seg`, sortable tables). Do not require a builder call for something plain HTML can express.
- `kit.<control>()` builds the same `k-<control>` markup; it must not create a state or structure the HTML form cannot.
- Page layout stays in HTML or a `<template>`; JS fills text, attributes and handlers.

## 2. State lives in the DOM
- Use native and ARIA state: `[aria-pressed]`, `[aria-selected]`, `[aria-checked]`, `[aria-expanded]`, `[aria-busy]`, `[aria-invalid]`, `[aria-current]`, `[open]`, `:disabled`. CSS and tests read those, not private flags.
- One rule for a control that holds a value: `.value` reads it and sets it without an event; `change` bubbles from the control's root with the value in `detail`; a builder's `onChange` gets the same value. Use `fire()` from `web/js/base/dom.js`. One user action fires one `change`: stop the native event of inner inputs. Plain native controls (input, select, check) keep their native events.
- A control that is not a native input takes `disabled` and has `.disabled`, held in `aria-disabled` (`offSwitch()` in `dom.js`).
- No fixed English in a core control: every word it shows or reads out is in `web/js/base/text.js`, so `kit.text` can replace it. `tests/lib/speclib.py check` enforces this and the `change` rule.
- A control owns its listeners: every `on`, popup and observer has a stop/destroy that really stops delivery.

## 3. Keyboard and focus
- Everything reachable by mouse is reachable by keyboard: Tab order, arrows inside composite controls (menu, tabs, tree, listbox), Enter/Space to activate, Esc to close.
- Popups open without stealing focus unless `focusInput: true`. On close, focus returns to the trigger.
- Shortcuts go through `kit.shortcuts.register`, skip typing contexts unless `allowInInput`, and show up in the help list.
- Give each control a role and an accessible name (`aria-label` for icon-only buttons).

## 4. Overlays
- Esc and a click on the dimmed background close a dialog (resolves `null`); a menu closes on outside click, selection and Esc.
- Only one menu or popover of a kind is open at a time; opening a new one closes the old one.
- Overlays position from their anchor, flip near the viewport edge and never open off-screen.

## 5. Async and errors
- `kit.call` throws `Error(message)`; the caller shows it (`kit.toast(..., "danger")`) or handles it. Never swallow an error silently.
- Long actions set `[aria-busy]` and block repeat clicks (`kit.busy(button, promise)`).
- Destructive actions confirm first (`kit.confirm(..., { danger: true })`) and name what is lost.
- Show an empty state, not a blank box, when a list has no rows.

## 6. Performance
- Lists past a few hundred rows virtualize (`kit.vtable`, `kit.tree`). Do not render 100k nodes.
- Debounce search inputs; ignore a stale response if a newer request has been issued.
- Do not poll when an event (`kit.on`) can push.

## 7. Transport independence
- Page code talks to the backend only through `kit.call` / `kit.on`. No direct `fetch`, Electron, Tauri or Wails API in controls.
- A change to a Go route or event updates `docs/reference.md` and the Go tests in the same change.

## 8. Tests
- A behavioural rule gets a Chromium test in `tests/` (`python3 -m unittest discover -s tests -p "*_test.py"`). Use real clicks and keys, and assert the DOM state, not an implementation detail.
- Fix the cause of a flaky test; do not add sleeps.
