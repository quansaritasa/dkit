// transport.js — backend contract: call(method, args), on(event, fn), and the five host transports.
import { store } from "./store.js";
import { wasmTransport, loadWasmHost } from "./wasm-transport.js";

const TAURI_COMMAND = "dkit_call";      // the one Tauri command a host registers (hosts/tauri)
const ELECTRON_GLOBAL = "dkit";         // what the Electron preload exposes (hosts/electron)
// Only a Go host serves these two files. Held in variables so bundlers (Vite, webpack) do not try to resolve them at build time.
const GO_TRANSPORT = "../../transport.js";
const WAILS_RUNTIME = "/wails/runtime.js";

// ---------- Transport ----------
// A transport is { name, call(method, args) -> Promise<result>, listen(event, cb(data)) }.
// Detection order: setTransport() > Electron preload > Tauri > Go-served /kit/transport.js (Wails or HTTP dev server) > wasm (/kit/wasm/host.js, static hosting).
// Every host speaks the same contract: call(method, argsJSON) -> resultJSON | error message, emit(event, data).
let transport = null;
let detecting = null;
let gen = 0;

// setTransport replaces detection, e.g. for tests or a custom host.
export function setTransport(t) {
  gen++;
  if (transport && transport !== t && typeof transport.close === "function") transport.close();
  transport = t;
  detecting = t ? Promise.resolve(t) : null;
  wired.clear();
  if (t && typeof t.listen === "function") {
    for (const [name, set] of handlers) if (set.size) { wired.add(name); t.listen(name, (data) => dispatch(name, data)); }
  }
}

// stopAll runs and drops every unsubscribe a transport collected; one that throws does not stop the rest.
const stopAll = (offs) => offs.splice(0).forEach((f) => { try { f(); } catch { /* ignore */ } });
const unwrap = (e) => new Error(String((e && e.message) || e).replace(/^Error invoking remote method '[^']+': (?:Error: )?/, ""));

export function electronTransport(api = window[ELECTRON_GLOBAL]) {
  const offs = [];
  return {
    name: "electron",
    async call(method, args) { try { return JSON.parse(await api.call(method, JSON.stringify(args ?? null))); } catch (e) { throw unwrap(e); } },
    listen(name, cb) { const off = api.on(name, cb); if (typeof off === "function") offs.push(off); },
    close() { stopAll(offs); },
  };
}

export function tauriTransport(api = window.__TAURI__) {
  let closed = false;
  const offs = [];
  return {
    name: "tauri",
    async call(method, args) { try { return JSON.parse(await api.core.invoke(TAURI_COMMAND, { method, args: JSON.stringify(args ?? null) })); } catch (e) { throw unwrap(e); } },
    listen(name, cb) {
      Promise.resolve(api.event.listen(name, (e) => cb(e.payload)))
        .then((off) => { if (typeof off !== "function") return; if (closed) off(); else offs.push(off); })
        .catch((e) => console.error("dkit: tauri listen failed", e));
    },
    close() { closed = true; stopAll(offs); },
  };
}

export function wailsTransport(runtime, bridge) {
  const offs = [];
  return {
    name: "wails",
    async call(method, args) { try { return JSON.parse(await runtime.Call.ByName(bridge, method, JSON.stringify(args ?? null))); } catch (e) { throw unwrap(e); } },
    listen(name, cb) { const off = runtime.Events.On(name, (ev) => cb(ev.data)); if (typeof off === "function") offs.push(off); },
    close() { stopAll(offs); },
  };
}

// The phone token lives in localStorage so it survives closing the browser; sessionStorage dies with the tab.
const TOKEN_KEY = "kit-token";
const RECONNECT_MS = 1500; // wait before reopening a dropped /kit/events stream
const keep = {
  get() { try { return localStorage.getItem(TOKEN_KEY) || store.get(TOKEN_KEY, ""); } catch { return store.get(TOKEN_KEY, ""); } },
  set(v) { try { localStorage.setItem(TOKEN_KEY, v); } catch { store.set(TOKEN_KEY, v); } },
  del() { try { localStorage.removeItem(TOKEN_KEY); } catch { /* ignore */ } store.del(TOKEN_KEY); },
};

export function httpTransport(base = "") {
  let tok = "";
  const token = () => {
    if (!tok) {
      const p = new URLSearchParams(location.hash.slice(1));
      const fromHash = p.get("token");
      if (fromHash) {
        tok = fromHash;
        p.delete("token");
        const rest = p.toString();
        try { history.replaceState(null, "", location.pathname + location.search + (rest ? "#" + rest : "")); } catch { /* ignore */ }
        keep.set(tok);
      } else {
        tok = keep.get();
      }
    }
    return tok;
  };
  let ctl = null;
  let retryTimer = 0;
  const subs = new Map();
  const emit = (raw) => { let e; try { e = JSON.parse(raw); } catch { return; } const f = subs.get(e.name); if (f) f(e.data); };
  const pump = async (myCtl) => {
    if (ctl !== myCtl || myCtl.signal.aborted) return;
    try {
      const res = await fetch(base + "/kit/events", { headers: { Authorization: "Bearer " + token(), Accept: "text/event-stream" }, signal: myCtl.signal });
      if (!res.ok || !res.body) { if (res.status === 401) return; throw new Error("HTTP " + res.status); }
      const rd = res.body.getReader(), dec = new TextDecoder();
      let buf = "", cr = false;
      const drain = (eof) => {
        if (eof && buf) buf += "\n\n";
        for (let i; (i = buf.indexOf("\n\n")) >= 0; ) {
          const chunk = buf.slice(0, i);
          buf = buf.slice(i + 2);
          const data = [];
          for (const line of chunk.split("\n")) if (line.startsWith("data:")) data.push(line.slice(line[5] === " " ? 6 : 5));
          if (data.length) emit(data.join("\n"));
        }
      };
      for (;;) {
        const { done, value } = await rd.read();
        let s = done ? dec.decode() : dec.decode(value, { stream: true });
        if (cr) { cr = false; if (s.startsWith("\n")) s = s.slice(1); }
        if (!done && s.endsWith("\r")) cr = true;
        buf += s.replace(/\r\n?/g, "\n");
        drain(done);
        if (done) break;
      }
    } catch { /* reconnect unless closed */ }
    if (ctl === myCtl && !myCtl.signal.aborted) retryTimer = setTimeout(() => pump(myCtl), RECONNECT_MS);
  };
  return {
    name: "http",
    async call(method, args) {
      const r = await fetch(base + "/kit/call", {
        method: "POST",
        headers: { Authorization: "Bearer " + token(), "Content-Type": "application/json" },
        body: JSON.stringify({ method, args: args ?? null }),
      });
      if (r.status === 401) { tok = ""; keep.del(); } // rotated or stale: forget it so a fresh link takes over
      if (!r.ok) { const j = await r.json().catch(() => ({})); throw new Error(j.error || "HTTP " + r.status); }
      return r.json();
    },
    listen(name, cb) {
      subs.set(name, cb);
      if (ctl) return;
      ctl = new AbortController();
      pump(ctl);
    },
    close() {
      clearTimeout(retryTimer);
      if (ctl) { ctl.abort(); ctl = null; }
      subs.clear();
    },
  };
}

function detect() {
  if (detecting) return detecting;
  const myGen = gen;
  const p = (async () => {
    if (typeof window !== "undefined" && window[ELECTRON_GLOBAL] && typeof window[ELECTRON_GLOBAL].call === "function") return electronTransport();
    if (typeof window !== "undefined" && window.__TAURI__ && window.__TAURI__.core) return tauriTransport();
    const go = await import(/* @vite-ignore */ GO_TRANSPORT).catch(() => null); // generated by the Go host
    if (go && go.mode === "wails") return wailsTransport(await import(/* @vite-ignore */ WAILS_RUNTIME), go.bridge);
    if (go && go.mode === "http") return httpTransport();
    const w = await loadWasmHost();
    if (w) return wasmTransport(w);
    throw new Error("dkit: no backend found. Use the Electron preload, the Tauri command, a Go host, the wasm host, or kit.setTransport().");
  })().then((t) => (gen === myGen ? (transport = t) : transport), (e) => { if (detecting === p) detecting = null; throw e; });
  detecting = p;
  return p;
}

// transportName resolves to "electron" | "tauri" | "wails" | "http" | "wasm" | a custom name.
export const transportName = async () => (await detect()).name;

// call runs a backend route. Throws Error(message) on failure.
export async function call(method, args) {
  return (await detect()).call(method, args);
}

// on subscribes to backend events. One native listener per name; the returned stop() really stops delivery.
const handlers = new Map();
const wired = new Set();
const dispatch = (name, data) => (handlers.get(name) || []).forEach((f) => { try { f(data); } catch (e) { console.error(e); } });
export function on(name, fn) {
  if (!handlers.has(name)) handlers.set(name, new Set());
  handlers.get(name).add(fn);
  const myGen = gen;
  detect().then((t) => {
    if (gen !== myGen || !t || typeof t.listen !== "function" || !handlers.get(name)?.size || wired.has(name)) return;
    wired.add(name);
    t.listen(name, (data) => dispatch(name, data));
  }).catch(() => {});
  return () => handlers.get(name)?.delete(fn);
}
