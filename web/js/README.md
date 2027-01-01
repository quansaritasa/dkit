# web/js

ES modules behind `web/kit.js`, in four layers. A layer imports only from the layers before it (`tests/base/layers_test.py`).

- `base/` — no-state helpers: DOM builders, text table, OS tag, store, transport (`kit.call`, `kit.on`).
- `services/` — app-wide singletons: dialog, toast, theme, shortcuts, tooltip, markdown, custom overrides.
- `controls/` — single controls; `menu/` holds menu, picker and select; `accordion/` its state and DOM wiring; `delegated/` the document-level behaviour (ripple, toggle, segmented scroll, toolbar keys, range fill).
- `widgets/` — composite widgets; feature folders `chart/`, `chatbox/`, `vtable/`, `tree/`, `tiles/` (tiling panes), `tabbar/` (document tabs), `split/` (split panes and the stacked pane switch), `date/` (calendar, datepicker), `dialogs/` (folder picker, palette, pick path, remote connect, settings search).
