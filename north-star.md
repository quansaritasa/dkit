# dkit north star

Read this before any decision. If this file and a task text disagree, this file wins until the owner
changes it. If both are silent, use **Deciding alone** below.

Until 2026-12-25 dkit followed `../dcoder/north-star.md`. This file replaces that for dkit; the
dkit rules dcoder set (build in dkit first, 200-line files, tests) carry over below.

## What dkit is

A desktop UI kit in plain CSS and JavaScript — themes, skins, controls, effects, charts — with no
framework and no build step. One page runs unchanged on Wails (Go), Electron, Tauri and a browser,
through one transport contract (`kit.call`, `kit.on`).

The goal is **speed**: reading, changing, porting and shipping an app on dkit is faster than
without it.

## Goals

In this order.

1. **Any app can move onto dkit.** A web or Electron app — on dkit or not — is rebuilt on dkit with
   its own look kept as the default skin (`[data-skin="<app>"]`), switchable to every dkit skin. See
   `port-app.md`.
2. **Any host, any backend language.** The page only knows `kit.call` / `kit.on`; a backend is a set
   of route handlers that can be rewritten in Go, Rust or Node without touching the page.
3. **Every control has a readable contract.** One spec per control (`web/spec/<control>.kit.json`)
   is the single source for living docs, types, conformance tests, lint and port specs. See
   `control-spec.md`.
4. **Used worldwide.** English-first docs, i18n string tables, RTL and CJK support, packages on npm,
   Go and crates.io, listed where developers look. See `growth.md`.

Success = someone outside the owner's repos finds dkit, ports an app onto it, switches skins, and
moves its backend to another language without the UI breaking.

## Hard decisions (do not revisit)

| Topic | Decision |
|---|---|
| Stack | Plain CSS + ES modules. No framework, no build step, no runtime dependency in `web/`. |
| Contract | Page ↔ host only through `call(method, argsJSON) → resultJSON \| error` and `emit(event, data)`. Every host implements the same contract. |
| Markup | UI layout is static HTML with `k-*` classes. JS fills content and wires handlers; it builds structure only in builders (`kit.<control>()`). |
| Skins | A skin is `[data-skin="<name>"]` in `web/css/skin-<name>*.css`, built on `--k-*` tokens. An app's own look is a skin, never app-local CSS outside skin files. |
| Control specs | JSON, parsed with the standard library in Go and JS. Docs, `kit.d.ts` and reference sections are generated from specs once a control has one; never hand-edit the generated parts. |
| Units | As `AGENTS.md`: `rem` through tokens, `em` for icons, `px` for hairlines, no fixed `max-width`. |
| Vendored code | `web/md`, `web/inspector`, `web/color`, `web/qr` are fixed upstream and re-vendored, never edited here. |
| Cloning | `port-app` is for the owner's apps or apps whose licence allows it. A default skin is built from tokens; logos, licensed fonts and trademarks are not copied. |

## Code rules

- **A code file stays at or under 200 lines** (`.go`, `.js`, `.css`). Split before it grows past.
- Before any UI or behaviour change, read `docs/ui-principles.md` and `docs/behavior-principles.md`.
- Every control works in every skin, theme and OS, with WAI-ARIA, keyboard and touch (`ui-control`).
- Hosts mirror each other: a route or event added to one host is added to all, with tests.
- Validate input at trust boundaries (dev server token and origin checks, paths from the page).
- No unrequested abstractions. Reuse before writing. Delete before adding.

## Deciding alone

Work through these in order. Stop at the first that answers.

1. Is it in the tables or rules above? Do that.
2. Do `AGENTS.md`, `docs/reference.md` or an earlier line in `docs/decisions.md` settle it? Follow it.
3. Does it make reading, changing or porting an app faster for an outside user? Prefer that.
4. Which option is smaller, reversible and testable? Pick it.
5. Still tied? Pick the one that keeps hosts in sync and saved user settings (skin and theme names)
   working.

Record each non-trivial decision as one dated line in `docs/decisions.md`, newest on top: the
decision, the reason, and the rule above that settled it.

**Ask the owner only if** the choice is irreversible, renames or removes a public class, token,
route or skin, breaks a host (dcoder and other sibling repos pin dkit), or contradicts a hard
decision above. Everything else: decide, log, continue.

## Definition of done (every task)

- The behaviour works in the gallery (`make gallery`) or, for host logic, through a host test.
- `make test` passes.
- No code file over 200 lines.
- `README.md`, `docs/reference.md` and any control spec still match what the code does.
- A line in `docs/decisions.md` for each non-trivial decision.
