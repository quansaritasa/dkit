// dkit host for Electron (main process). Same contract as the Go and Tauri hosts:
//   call(method, argsJSON) -> resultJSON | Error(message)      emit(event, data)
// No top-level require("electron"): pass ipcMain / protocol / net in, so this file is testable with plain Node.
"use strict";
const fs = require("node:fs");
const path = require("node:path");
const { pathToFileURL } = require("node:url");

// ---------- Config ----------
const CALL_CHANNEL = "dkit:call";
const EVENT_CHANNEL = "dkit:event";
const SCHEME = "app"; // pages load from app://local/… so absolute /kit/… imports work

// Router maps method names to handlers: async (args) => result. Throw an Error to send its message to the page.
class Router {
  constructor() { this.routes = new Map(); }
  handle(name, fn) {
    if (typeof fn !== "function") throw new TypeError("dkit: handler must be a function");
    if (this.routes.has(name)) throw new Error("dkit: duplicate route " + name);
    this.routes.set(name, fn);
    return this;
  }
  names() { return [...this.routes.keys()].sort(); }
  async call(method, argsJSON) {
    const fn = this.routes.get(method);
    if (!fn) throw new Error(`unknown method "${method}"`);
    let args = null;
    const raw = typeof argsJSON === "string" ? argsJSON.trim() : "";
    if (raw) {
      try { args = JSON.parse(raw); } catch (e) { throw new Error("bad arguments: " + e.message); }
    }
    const out = await fn(args);
    const encoded = JSON.stringify(out === undefined ? null : out);
    if (encoded === undefined) throw new Error("encode failed");
    return encoded;
  }
}

// attach wires the router to IPC: attach(router, ipcMain). Rejects calls from non-app://local frames.
function attach(router, ipcMain) {
  ipcMain.handle(CALL_CHANNEL, async (event, method, argsJSON) => {
    const frameUrl = event?.senderFrame?.url;
    let ok = false;
    if (typeof frameUrl === "string" && frameUrl.length > 0) {
      try {
        const u = new URL(frameUrl);
        ok = u.protocol === `${SCHEME}:` && u.host === "local";
      } catch { ok = false; }
    }
    if (!ok) throw new Error("unauthorized sender");
    return router.call(method, argsJSON);
  });
  return () => ipcMain.removeHandler(CALL_CHANNEL);
}

// emitter returns emit(event, data) for one window: const emit = emitter(win.webContents).
// Payloads are JSON-normalized to match Go and Tauri hosts.
function emitter(webContents) {
  return (name, data) => {
    if (!webContents || webContents.isDestroyed?.() || webContents.isCrashed?.()) return;
    let payload = null;
    try {
      const encoded = JSON.stringify(data === undefined ? null : data);
      if (encoded === undefined) return;
      payload = JSON.parse(encoded);
    } catch { return; }
    webContents.send(EVENT_CHANNEL, String(name), payload);
  };
}

// registerScheme must run before app "ready": registerScheme(protocol).
function registerScheme(protocol) {
  protocol.registerSchemesAsPrivileged([{ scheme: SCHEME, privileges: { standard: true, secure: true, supportFetchAPI: true } }]);
}

function withinBase(base, candidate) {
  const rel = path.relative(base, candidate);
  return Boolean(rel) && rel !== ".." && !rel.startsWith(".." + path.sep) && !path.isAbsolute(rel);
}

function resolveTarget(urlPath, { appDir, dkitDir }) {
  let p;
  try { p = decodeURIComponent(urlPath); } catch { return null; }
  if (p.includes("\0")) return null;
  const isKit = p.startsWith("/kit/");
  const [root, rel] = isKit ? [dkitDir, p.slice(5)] : [appDir, p === "/" ? "index.html" : p.slice(1)];
  if (!rel || rel.endsWith("/") || rel.endsWith("\\")) return null;
  const base = path.resolve(root);
  const file = path.resolve(base, rel);
  return withinBase(base, file) ? { root: base, file } : null;
}

// resolve maps an app:// URL path to a file: /kit/* -> dkitDir, everything else -> appDir (index.html for "/").
// Returns null for malformed URLs, NUL bytes, trailing directory slashes, or paths that escape their root.
function resolve(urlPath, dirs) {
  return resolveTarget(urlPath, dirs)?.file ?? null;
}

// serve answers app://local/… from disk: serve(protocol, net, { appDir, dkitDir }). Load the window with url().
function serve(protocol, net, dirs) {
  protocol.handle(SCHEME, async (req) => {
    if (req.method !== "GET" && req.method !== "HEAD") return new Response("method not allowed", { status: 405 });
    let u;
    try { u = new URL(req.url); } catch { return new Response("bad request", { status: 400 }); }
    if (u.host !== "local") return new Response("not found", { status: 404 });
    const target = resolveTarget(u.pathname, dirs);
    if (!target) return new Response("not found", { status: 404 });
    let realFile;
    try {
      const [realBase, realTarget] = await Promise.all([fs.promises.realpath(target.root), fs.promises.realpath(target.file)]);
      if (!withinBase(realBase, realTarget)) return new Response("not found", { status: 404 });
      const st = await fs.promises.stat(realTarget);
      if (!st.isFile()) return new Response("not found", { status: 404 });
      realFile = realTarget;
    } catch {
      return new Response("not found", { status: 404 });
    }
    try {
      const res = await net.fetch(pathToFileURL(realFile).toString());
      const headers = new Headers(res.headers);
      headers.set("X-Content-Type-Options", "nosniff");
      if (req.method === "HEAD") {
        await res.body?.cancel?.();
        return new Response(null, { status: res.status, statusText: res.statusText, headers });
      }
      return new Response(res.body, { status: res.status, statusText: res.statusText, headers });
    } catch {
      return new Response("not found", { status: 404 });
    }
  });
}

const url = (page = "/") => `${SCHEME}://local${page.startsWith("/") ? page : "/" + page}`;

// dkitWebDir is the folder with kit.css / kit.js (the installed @quansaritasa/dkit package, or the sibling web/ in this repo).
function dkitWebDir() {
  try { return path.dirname(require.resolve("@quansaritasa/dkit/kit.css")); }
  catch { return path.resolve(__dirname, "..", "..", "web"); }
}

module.exports = { Router, attach, emitter, registerScheme, serve, resolve, url, dkitWebDir, CALL_CHANNEL, EVENT_CHANNEL };
