# dkit-tauri

Tauri 2 host for [dkit](https://github.com/quansaritasa/dkit): a lock-free method router (`Router::handle`, `Router::bind`) and the `dkit_call` Tauri command matching the Go and Electron wire contract.

## Usage

Add to `Cargo.toml`:

```toml
dkit-tauri = { version = "0.8", features = ["tauri"] }
```

Register in `src/main.rs`:

```rust
let mut router = dkit_tauri::Router::new();
router.bind("ping", |_: ()| Ok::<_, String>("pong"));
tauri::Builder::default()
    .manage(router)
    .invoke_handler(tauri::generate_handler![dkit_tauri::dkit_call])
    .run(tauri::generate_context!())?;
```

See the [dkit reference](https://github.com/quansaritasa/dkit/blob/main/docs/reference.md) for frontend setup.
