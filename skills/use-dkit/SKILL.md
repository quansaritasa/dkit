---
name: use-dkit
description: Put dkit into an existing app - inject the kit into its own pages, in place, keeping its backend, routes, ids and scripts. Use when the user wants an app or page to use dkit, to move, port or convert a screen to dkit, or says "use-dkit", "inject dkit" or "port-app". Also covers rebuilding a screen from only a screenshot.
---

# use-dkit: put dkit into an app that exists

Result: the app's own page, in the app's own repo, drawn with dkit controls. Its backend, data, routes, ids and scripts stay. No clone, no sample data, no stand-in backend.

`D` below is `<dkit>/.local/venv/Scripts/python.exe <dkit>/skills/use-dkit/dkit.py` on Windows (`python3 …` elsewhere, with Playwright). `<dkit>` is the repo this file is in: follow the link if the skill is linked into `~/.claude/skills`. Paths can be in any repo. If the user wants to review first, or the app is live, work on a copy and leave the app alone.

## Steps (one page: about five commands)
1. **Before picture, first:** `D check <page or URL> before.png`. Use the running app's address when it needs a server. It names the widgets on screen. Errors about kit.css are expected here. An app that needs its shell (Electron, Tauri) runs in a browser with a small stand-in for its bridge: one script that answers its calls from sample data.
2. **Inject:** `D inject <files or folder>`. It adds the classes to every native widget, links the kit, and writes `dkit-app.css` (one per folder), which loads last and gives kit controls the kit's look. The app's CSS is not touched and keeps the layout, what is hidden, and everything without a kit class. A page that links the kit already keeps its address. `--dry` only lists. Where the kit comes from: `--kit <address>` when a dkit host serves it (default `/kit`), `--copy` for plain files, the npm package for a bundled app (it prints the lines to add).
3. **Colours:** `D colours <css>`. If the app already maps `--k-*` to its own variables, colours are done: keep that. Otherwise point the most used variables (often under ten) at the kit's, at the end of `dkit-app.css`: `:root { --panel: var(--k-surface); --text: var(--k-text); --border: var(--k-line); --muted: var(--k-muted) }`. This makes dark mode and skins work; do not restyle rule by rule.
4. **Decide** only what `inject` listed under `decide:` and markup built in scripts. Get all the contracts in one call: `D spec dialog menu combobox`. Do not open files in `web/spec`.
5. **Check once:** `D check <page or URL> out.png --before before.png`. One image shows before, light and dark. Fix everything it shows in one edit, then check again.
6. **Try it** in the app: open every menu, dialog and settings tab, and look at each. `check` does not open popups, and that is where most leftovers are.

## Keep it fast
- Never read all contracts, hand-map widgets `inject` already did, or write a map, routes or sample data for an app that exists.
- Several pages: inject the folder once and do the colours once; after that each page is steps 4 to 6.
- Run commands that do not depend on each other in the same turn.
- Stop when `check` is clean and the image looks right. A pixel copy of the old look is not the goal. Make a skin only when the user asks to keep the old look (`ui-new-skin`).

## Rules
- Do not remove the app's classes: its scripts and layout may use them. Delete its dead control CSS only when the user asks.
- `!important` in the app's CSS beats the kit: remove it on controls. A reset such as `* { margin: 0; padding: 0 }` flattens kit parts: put it in a layer, `@layer reset { … }`, declared before the kit.
- The app's own shape on one control (joined halves, a glyph size) goes in `dkit-app.css` in `@layer dkit.custom`; unlayered rules on a kit control are ignored.
- Take the class off again where the button is not a button to look at: edge handles, icons laid over text, picture cards, a full-height code editor.
- An app with its own light/dark switch gets `data-k-theme="app"` on `<html>`: the kit then follows `html.dark`. Without it kit.js applies its own saved or system theme and undoes the app's choice at load. An app that switches by something else sets `html.dark` too.
- Skins `geo` and `ink` bring their own accent. An app that keeps its accent sets `--k-geo-c`, `--k-geo-c2` and `--k-ink-c` to it, in `@layer dkit.custom`: `[data-skin="geo"] { --k-geo-c: var(--k-accent-text); --k-geo-c2: var(--k-accent-text) }`.
- A slider the app moves from script needs its track refilled: set `--k-range-pct` on the input to `(value - min) / (max - min) * 100%`.
- A control that looks wrong when used exactly as its contract says is a kit bug: use `ui-control`.
- Changing an app's files is the job; its data is not. Against an address that is not local, `check` only lets GET through.
- Tabs the app switches itself take `data-manual` (`inject` adds it). A picker over a long list is `combobox`; over a few fixed values, `select`. Rows grouped under headings are a `table` with a `tbody` per group; `vtable` has no groups.

## Only a screenshot, no source
Rebuild it in a new folder, as in `examples/sprint-board`: `ui-map.json` (widget, control, `uses`, and `missing`), `contract.json` (routes), a page that sets `data-ready` on body, and a skin if the look must stay. `D check <folder> out.png --before <screenshot>` checks all of them. Only for an app the user owns or may copy; do not commit the screenshot, photos of people, logos or private data.

## Make the next run better
Something you did by hand twice becomes a rule in `markup.py` (tag, class and role maps) or `inject.py` (links, sheet); a mistake `check` missed becomes a check in `contracts.py`.
