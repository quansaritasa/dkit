// dkit preload: exposes window.dkit = { call(method, argsJSON), on(event, cb) } for kit.js.
// Use as the BrowserWindow preload (works with contextIsolation and sandbox on).
"use strict";
const { contextBridge, ipcRenderer } = require("electron");

// ---------- Config ----------
const CALL_CHANNEL = "dkit:call";
const EVENT_CHANNEL = "dkit:event";

const subs = new Map();
ipcRenderer.on(EVENT_CHANNEL, (_event, name, data) => (subs.get(name) || []).forEach((cb) => cb(data)));

contextBridge.exposeInMainWorld("dkit", {
  call: (method, argsJSON) => ipcRenderer.invoke(CALL_CHANNEL, String(method), argsJSON == null ? "null" : String(argsJSON)),
  on: (name, cb) => {
    if (!subs.has(name)) subs.set(name, new Set());
    subs.get(name).add(cb);
  },
});
