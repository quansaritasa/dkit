// dkit host for Electron (main process). Same contract as the Go and Tauri hosts:
//   call(method, argsJSON) -> resultJSON | Error(message)      emit(event, data)
// No top-level require("electron"): pass ipcMain / protocol / net in, so this file is testable with plain Node.
"use strict";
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
    return JSON.stringify(out === undefined ? null : out);
  }
}

// attach wires the router to IPC: attach(router, ipcMain).
function attach(router, ipcMain) {
  ipcMain.handle(CALL_CHANNEL, (_event, method, argsJSON) => router.call(method, argsJSON));
  return () => ipcMain.removeHandler(CALL_CHANNEL);
}

// emitter returns emit(event, data) for one window: const emit = emitter(win.webContents).
function emitter(webContents) {
  return (name, data) => { if (!webContents.isDestroyed || !webContents.isDestroyed()) webContents.send(EVENT_CHANNEL, name, data); };
}

// registerScheme must run before app "ready": registerScheme(protocol).
function registerScheme(protocol) {
  protocol.registerSchemesAsPrivileged([{ scheme: SCHEME, privileges: { standard: true, secure: true, supportFetchAPI: true } }]);
}

// resolve maps an app:// URL path to a file: /kit/* -> dkitDir, everything else -> appDir (index.html for "/").
// Returns null for malformed URLs, directories, or paths that escape their root.
function resolve(urlPath, { appDir, dkitDir }) {
  let p;
  try { p = decodeURIComponent(urlPath); } catch { return null; }
  const [root, rel] = p.startsWith("/kit/") ? [dkitDir, p.slice(5)] : [appDir, p === "/" ? "index.html" : p.slice(1)];
  if (!rel) return null;
  const file = path.resolve(root, rel);
  const base = path.resolve(root);
  return file.startsWith(base + path.sep) ? file : null;
}

// serve answers app://local/… from disk: serve(protocol, net, { appDir, dkitDir }). Load the window with url().
function serve(protocol, net, dirs) {
  protocol.handle(SCHEME, (req) => {
    const file = resolve(new URL(req.url).pathname, dirs);
    if (!file) return new Response("not found", { status: 404 });
    return net.fetch(pathToFileURL(file).toString());
  });
}

const url = (page = "/") => `${SCHEME}://local${page.startsWith("/") ? page : "/" + page}`;

// dkitWebDir is the folder with kit.css / kit.js (the installed @quansaritasa/dkit package, or the sibling web/ in this repo).
function dkitWebDir() {
  try { return path.dirname(require.resolve("@quansaritasa/dkit/kit.css")); }
  catch { return path.resolve(__dirname, "..", "..", "web"); }
}

module.exports = { Router, attach, emitter, registerScheme, serve, resolve, url, dkitWebDir, CALL_CHANNEL, EVENT_CHANNEL };
