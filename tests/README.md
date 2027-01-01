# tests

Python unittest suites (static and Chromium through Playwright), grouped like `web/js`. Run all: `python3 -m unittest discover -s tests -p "*_test.py"`. Each folder's `__init__.py` puts `lib/` on the import path. Go tests sit next to their code.

- `lib/` — shared helpers: `kitpage` (blank page with the kit), `server` (template dev server), `skincss`, spec tools.
- `base/` — layering, units, OS scaling, font centring, text table, window head.
- `controls/` — icons, bubble, drawer, filter, tabs, toolbar, table headers, pure state; `btn/` for buttons, `menu/` for menus, context menu and font select.
- `services/` — markdown, shortcuts, theme follow, custom overrides, popups, tooltips; `dialog/` for dialogs, `toast/` for toasts and the toast queue.
- `widgets/` — chatbox, split, sidebar, shell, hud, reply, dropzone; `tree/`, `vtable/`, `tiles/` per widget; `dialogs/` for palette, pick path, remote connect, settings search.
- `skins/` — every-skin guards, skin-only looks, themes, depth and panel shadows.
- `spec/` — control contracts match the code and the running control; the use-dkit tool.
- `kit/` — whole-kit and gallery checks, hosts, audit regressions.
