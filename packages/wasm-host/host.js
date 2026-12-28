// host.js — loads dkit.wasm (Go routes compiled for the browser) and exposes it to kit.js's "wasm" transport.
// Sits next to wasm_exec.js and dkit.wasm (build.sh puts all three together). Default export: { call, listen }.
// call(method, argsJSON) -> Promise<string>; listen(cb(name, dataJSON)) -> off. One load is shared by every caller.

const here = (name) => new URL(name, import.meta.url).href;
let loading = null;

function classicScript(src) {
  return new Promise((resolve, reject) => {
    const s = document.createElement("script");
    s.src = src;
    s.onload = resolve;
    s.onerror = () => reject(new Error("dkit wasm: cannot load " + src));
    document.head.append(s);
  });
}

async function instantiate(go) {
  const res = await fetch(here("dkit.wasm"));
  if (!res.ok) throw new Error("dkit wasm: dkit.wasm HTTP " + res.status);
  try {
    return await WebAssembly.instantiateStreaming(res.clone(), go.importObject);
  } catch { // the server sent the wrong MIME type: compile from bytes instead
    return WebAssembly.instantiate(await res.arrayBuffer(), go.importObject);
  }
}

async function start() {
  if (typeof globalThis.Go !== "function") await classicScript(here("wasm_exec.js"));
  const go = new globalThis.Go();
  const { instance } = await instantiate(go);
  go.run(instance).catch((e) => console.error("dkit wasm: stopped", e)); // blocks forever: ServeWasm never returns
  for (let i = 0; i < 600 && !globalThis.dkitWasm; i++) await new Promise((r) => setTimeout(r, 10));
  if (!globalThis.dkitWasm) throw new Error("dkit wasm: the module did not call kit.ServeWasm");
  return globalThis.dkitWasm;
}

const ready = () => (loading ||= start().catch((e) => { loading = null; throw e; }));

export default {
  async call(method, argsJSON) { return (await ready()).call(method, argsJSON); },
  listen(cb) {
    let off = null, gone = false;
    ready().then((h) => { if (gone) return; off = h.listen(cb); }).catch((e) => console.error(e));
    return () => { gone = true; if (typeof off === "function") off(); off = null; };
  },
};
