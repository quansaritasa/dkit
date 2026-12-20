// dkit preload: exposes window.dkit = { call(method, argsJSON), on(event, cb) } for kit.js.
// Use as the BrowserWindow preload (works with contextIsolation and sandbox on).
"use strict";
const { contextBridge, ipcRenderer } = require("electron");

// ---------- Config ----------
const CALL_CHANNEL = "dkit:call";
const EVENT_CHANNEL = "dkit:event";

const subs = new Map();
ipcRenderer.on(EVENT_CHANNEL, (_event, name, data) => {
  for (const cb of subs.get(name) || []) {
    try { cb(data); } catch (e) { console.error(e); }
  }
});

contextBridge.exposeInMainWorld("dkit", {
  call: (method, argsJSON) => ipcRenderer.invoke(CALL_CHANNEL, String(method), argsJSON == null ? "null" : String(argsJSON)),
  on: (name, cb) => {
    if (typeof cb !== "function") throw new TypeError("dkit: callback must be a function");
    const key = String(name);
    if (!subs.has(key)) subs.set(key, new Set());
    const set = subs.get(key);
    set.add(cb);
    return () => {
      set.delete(cb);
      if (set.size === 0) subs.delete(key);
    };
  },
});
