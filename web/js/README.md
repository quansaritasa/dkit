# web/js

ES modules behind `web/kit.js`, in four layers. A layer imports only from the layers before it (`tests/base/layers_test.py`).

- `base/` — no-state helpers: DOM builders, text table, OS tag, store, transport (`kit.call`, `kit.on`).
- `services/` — app-wide singletons: dialog, toast, theme, shortcuts, tooltip, markdown, custom overrides.
- `controls/` — single controls; `menu/` holds menu, picker and select.
- `widgets/` — composite widgets; feature folders `chart/`, `chatbox/`, `vtable/`, `tree/`, `tiles/` (tiling panes), `date/` (calendar, datepicker), `dialogs/` (folder picker, palette, pick path, remote connect, settings search).
