// wasm-transport.js — the "wasm" transport: Go routes compiled to wasm and running inside the page.
// The loader (packages/wasm-host/host.js, published at /kit/wasm/host.js by scripts/pages.sh) default-exports
// { call(method, argsJSON) -> Promise<string>, listen(cb(name, dataJSON)) -> off }. Only static hosting has it.

// Held in a variable so bundlers (Vite, webpack) do not try to resolve a file only a wasm build ships.
const WASM_HOST = "../../wasm/host.js";

const unwrap = (e) => new Error(String((e && e.message) || e));

export function wasmTransport(host) {
  const subs = new Map();
  let off = null;
  const route = (name, raw) => {
    const set = subs.get(name);
    if (!set) return;
    let data;
    try { data = typeof raw === "string" ? JSON.parse(raw) : raw; } catch { return; }
    set.forEach((cb) => { try { cb(data); } catch (e) { console.error(e); } });
  };
  return {
    name: "wasm",
    async call(method, args) { try { return JSON.parse(await host.call(method, JSON.stringify(args ?? null))); } catch (e) { throw unwrap(e); } },
    listen(name, cb) {
      if (!subs.has(name)) subs.set(name, new Set());
      subs.get(name).add(cb);
      if (!off) off = host.listen(route) || (() => {});
    },
    close() {
      subs.clear();
      if (typeof off === "function") { try { off(); } catch { /* ignore */ } }
      off = null;
    },
  };
}

// loadWasmHost resolves to the host object, or null when this deployment ships no wasm backend.
export async function loadWasmHost() {
  try {
    const m = await import(/* @vite-ignore */ WASM_HOST);
    return m.default || null;
  } catch { return null; }
}
