# tests

Python unittest suites (static and Chromium through Playwright), grouped like `web/js`. Run all: `python3 -m unittest discover -s tests -p "*_test.py"`. Each folder's `__init__.py` puts `lib/` on the import path. Go tests sit next to their code.

- `lib/` — shared helpers: `kitpage` (blank page with the kit), `server` (template dev server), `skincss`, spec tools.
- `base/` — layering, units, OS scaling, font centring, text table, window head.
- `controls/` — buttons, icons, bubble, drawer, filter, tabs, toolbar, table headers.
- `services/` — dialogs, markdown, shortcuts, toast, theme follow, custom overrides, popups.
- `widgets/` — chatbox, tree, vtable, split, sidebar, hud, reply, dropzone; `dialogs/` for palette, pick path, remote connect, settings search.
- `skins/` — every-skin guards, skin-only looks, themes, depth and panel shadows.
- `spec/` — control contracts match the code and the running control; the use-dkit tool.
- `kit/` — whole-kit and gallery checks, hosts, audit regressions.
