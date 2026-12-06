//! dkit host for Tauri 2. Same contract as the Go and Electron hosts:
//! `call(method, args_json) -> Result<result_json, message>` and `emit(event, data)`.
//!
//! ```ignore
//! let mut router = dkit_tauri::Router::new();
//! router.bind("items/add", |a: AddArgs| -> Result<Vec<Item>, String> { … });
//! tauri::Builder::default()
//!     .manage(router)
//!     .invoke_handler(tauri::generate_handler![dkit_tauri::dkit_call])
//!     .run(tauri::generate_context!())?;
//! ```
//! Page side: set `app.withGlobalTauri = true` in tauri.conf.json; kit.js then finds `window.__TAURI__`.
//! Events: `app.emit("items:changed", 3)` (tauri::Emitter) reaches `kit.on("items:changed", …)`.

use serde::{de::DeserializeOwned, Serialize};
use serde_json::Value;
use std::collections::BTreeMap;
use std::sync::Arc;

// ---------- Config ----------
/// Name of the Tauri command kit.js invokes (TAURI_COMMAND in web/js/base/transport.js).
pub const COMMAND: &str = "dkit_call";

type Handler = Arc<dyn Fn(Value) -> Result<Value, String> + Send + Sync>;

/// Maps method names ("repos", "backlog/add") to handlers.
#[derive(Default)]
pub struct Router {
    routes: BTreeMap<String, Handler>,
}

impl Router {
    pub fn new() -> Self {
        Self::default()
    }

    /// Registers a raw handler on JSON values. Panics on a duplicate name.
    pub fn handle<F>(&mut self, name: &str, f: F) -> &mut Self
    where
        F: Fn(Value) -> Result<Value, String> + Send + Sync + 'static,
    {
        assert!(!self.routes.contains_key(name), "dkit: duplicate route {name}");
        self.routes.insert(name.to_string(), Arc::new(f));
        self
    }

    /// Registers a typed handler: args decode into `A`, the result encodes from `R`.
    /// An `Err(message)` reaches the page as `Error(message)`.
    pub fn bind<A, R, F>(&mut self, name: &str, f: F) -> &mut Self
    where
        A: DeserializeOwned,
        R: Serialize,
        F: Fn(A) -> Result<R, String> + Send + Sync + 'static,
    {
        self.handle(name, move |v| {
            let args: A = match serde_json::from_value(v.clone()) {
                Ok(a) => a,
                Err(_) if v.is_null() => serde_json::from_value(Value::Object(Default::default()))
                    .map_err(|e| format!("bad arguments: {e}"))?,
                Err(e) => return Err(format!("bad arguments: {e}")),
            };
            serde_json::to_value(f(args)?).map_err(|e| e.to_string())
        })
    }

    fn resolve(&self, method: &str, args_json: &str) -> Result<(Handler, Value), String> {
        let h = self.routes.get(method).cloned().ok_or_else(|| format!("unknown method \"{method}\""))?;
        let args: Value = if args_json.trim().is_empty() {
            Value::Null
        } else {
            serde_json::from_str(args_json).map_err(|e| format!("bad arguments: {e}"))?
        };
        Ok((h, args))
    }

    /// Runs a method with JSON text in and out (what the command does).
    pub fn call(&self, method: &str, args_json: &str) -> Result<String, String> {
        let (h, args) = self.resolve(method, args_json)?;
        serde_json::to_string(&h(args)?).map_err(|e| e.to_string())
    }

    /// Registered method names, sorted.
    pub fn names(&self) -> Vec<&str> {
        self.routes.keys().map(String::as_str).collect()
    }
}

/// The one Tauri command kit.js calls. Register with `tauri::generate_handler![dkit_tauri::dkit_call]`
/// and `.manage(router)`. Runs handlers on Tokio's blocking pool so slow handlers don't block the UI or async workers.
#[cfg(feature = "tauri")]
#[tauri::command]
pub async fn dkit_call(router: tauri::State<'_, Router>, method: String, args: String) -> Result<String, String> {
    let (h, val) = router.resolve(&method, &args)?;
    let out = tauri::async_runtime::spawn_blocking(move || h(val))
        .await
        .map_err(|e| e.to_string())??;
    serde_json::to_string(&out).map_err(|e| e.to_string())
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde::Deserialize;

    #[derive(Deserialize)]
    struct Add {
        a: i64,
        b: i64,
    }

    #[derive(Deserialize, Default)]
    struct Opts {
        #[serde(default)]
        n: i64,
    }

    fn router() -> Router {
        let mut r = Router::new();
        r.bind("add", |x: Add| Ok::<_, String>(x.a + x.b));
        r.bind("unit", |_: ()| Ok::<_, String>("ok"));
        r.bind("opt", |x: Option<Add>| Ok::<_, String>(x.map(|a| a.a + a.b)));
        r.bind("def", |x: Opts| Ok::<_, String>(x.n));
        r.bind("fail", |_: Value| Err::<(), _>("text is empty".to_string()));
        r.handle("echo", Ok);
        r
    }

    #[test]
    fn calls_and_errors() {
        let r = router();
        assert_eq!(r.call("add", r#"{"a":2,"b":3}"#).unwrap(), "5");
        assert_eq!(r.call("unit", "null").unwrap(), r#""ok""#);
        assert_eq!(r.call("opt", "null").unwrap(), "null");
        assert_eq!(r.call("def", "null").unwrap(), "0");
        assert_eq!(r.call("echo", r#"{"k":[1,2]}"#).unwrap(), r#"{"k":[1,2]}"#);
        assert_eq!(r.call("fail", "{}").unwrap_err(), "text is empty");
        assert_eq!(r.call("nope", "null").unwrap_err(), "unknown method \"nope\"");
        assert!(r.call("add", "{bad").unwrap_err().starts_with("bad arguments"));
        assert!(r.call("add", r#"{"a":"x"}"#).unwrap_err().starts_with("bad arguments"));
        assert_eq!(r.names(), vec!["add", "def", "echo", "fail", "opt", "unit"]);
    }

    #[test]
    #[should_panic(expected = "duplicate route")]
    fn duplicate_route_panics() {
        let mut r = router();
        r.handle("add", Ok);
    }
}
