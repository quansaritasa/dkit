// dev-reload.js: on the browser dev server (cmd/web, which serves files live from disk), follow edits without a
// restart or a manual reload. A changed stylesheet is swapped in place, so the page keeps its state; a changed
// script or page reloads it. Polls /dev-stamp.txt, which cmd/web lists every web file's modified time in.
// Does nothing in a desktop host (Wails, Electron, Tauri) or when the server has no stamp file.
// Same host check as kit.js, not kit.transportName(): a page (the gallery) may swap in its own transport.
const desktop = window.dkit?.call || window.__TAURI__?.core; // Electron preload, Tauri: never ask for the Go file
const go = desktop ? null : await import("/kit/transport.js").catch(() => null);
const EVERY_MS = 5000; // how often to ask for /dev-stamp.txt: long enough to stay quiet in the network panel
if (go?.mode === "http") watch();

async function watch() {
  const read = async () => {
    try {
      const r = await fetch("/dev-stamp.txt", { cache: "no-store" });
      if (!r.ok) return null;
      return new Map((await r.text()).split("\n").filter(Boolean).map((l) => l.split(" ")));
    } catch { return undefined; } // server down or restarting: try again
  };
  let last = await read();
  if (last === null) return; // not served live
  const swapCss = () => {
    const v = Date.now();
    for (const old of document.querySelectorAll('link[rel="stylesheet"]')) {
      const url = new URL(old.href);
      if (url.origin !== location.origin) continue;
      url.searchParams.set("v", v); // a new URL refetches the sheet and its @imports (all served no-store)
      const next = old.cloneNode();
      next.href = url.href;
      next.onload = next.onerror = () => old.remove(); // drop the old sheet once the new one applies: no flash
      old.after(next);
    }
  };
  for (;;) {
    await new Promise((r) => setTimeout(r, EVERY_MS));
    if (document.hidden) continue;
    const now = await read();
    if (!now) continue;
    if (!last) { last = now; continue; }
    const changed = [...now].filter(([p, t]) => last.get(p) !== t).map(([p]) => p);
    last = now;
    if (!changed.length) continue;
    if (changed.every((p) => p.endsWith(".css"))) swapCss();
    else return location.reload();
  }
}
