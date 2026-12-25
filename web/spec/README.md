# web/spec

One contract per control (`<control>.kit.json`), checked against the schema in `control.schema.json` and the running control (`tests/spec/`). Folders mirror the layers.

- `controls/` — single controls; `input/` holds the value controls.
- `services/` — dialog, shortcuts, tooltip, toast.
- `widgets/` — composite widgets; `date/` and `dialogs/` match `web/js/widgets/`.
- `css/` — class-only parts (controls, display, fx, layout, lists, nav, overlay).
