# hosts

Non-Go hosts that speak the same page ↔ host contract as `go/kit`; a route or event added to one host is added to all.

- `electron/` — `@quansaritasa/dkit-electron`: main-process router, event emitter, preload and the `app://local/` protocol.
- `tauri/` — `dkit-tauri` crate: method router and the `dkit_call` command.
