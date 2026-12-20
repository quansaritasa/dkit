#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use serde::{Deserialize, Serialize};
use std::sync::{Arc, Mutex};
use tauri::{Emitter, Manager};

#[derive(Clone, Serialize)]
struct Item {
    text: String,
    status: &'static str,
}

#[derive(Deserialize)]
struct AddArgs {
    text: String,
}

fn main() {
    let items = Arc::new(Mutex::new(vec![
        Item { text: "Read the README".into(), status: "done" },
        Item { text: "Replace these routes".into(), status: "new" },
    ]));

    tauri::Builder::default()
        .setup(move |app| {
            let handle = app.handle().clone();
            let mut router = dkit_tauri::Router::new();
            let list = items.clone();
            router.bind("items", move |_: ()| {
                list.lock().map(|g| g.clone()).map_err(|_| "internal error".to_string())
            });
            let add_list = items.clone();
            router.bind("items/add", move |a: AddArgs| {
                let text = a.text.trim().to_string();
                if text.is_empty() {
                    return Err("text is empty".into());
                }
                let mut guard = add_list.lock().map_err(|_| "internal error".to_string())?;
                guard.push(Item { text, status: "new" });
                let count = guard.len();
                let out = guard.clone();
                let _ = handle.emit("items:changed", count);
                Ok(out)
            });
            app.manage(router);
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![dkit_tauri::dkit_call])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
