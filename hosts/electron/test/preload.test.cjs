// node --test hosts/electron/test: preload.cjs exposes the window.dkit shape web/js/base/transport.js expects.
"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const Module = require("node:module");
const path = require("node:path");
const { CALL_CHANNEL, EVENT_CHANNEL } = require("../main.cjs");

function loadPreload() {
  const exposed = {}, listeners = {}, invoked = [];
  const electron = {
    contextBridge: { exposeInMainWorld: (k, v) => { exposed[k] = v; } },
    ipcRenderer: { on: (ch, fn) => { listeners[ch] = fn; }, invoke: async (...a) => { invoked.push(a); return "42"; } },
  };
  const origLoad = Module._load;
  Module._load = (req, ...rest) => (req === "electron" ? electron : origLoad(req, ...rest));
  const file = path.join(__dirname, "..", "preload.cjs");
  delete require.cache[file];
  try { require(file); } finally { Module._load = origLoad; delete require.cache[file]; }
  return { exposed, listeners, invoked };
}

test("preload exposes dkit { call, on } on the shared channels", async () => {
  const { exposed, invoked } = loadPreload();
  assert.deepEqual(Object.keys(exposed), ["dkit"]);
  assert.deepEqual(Object.keys(exposed.dkit).sort(), ["call", "on"]);
  assert.equal(await exposed.dkit.call("add", '{"a":1}'), "42");
  await exposed.dkit.call("noop");
  assert.deepEqual(invoked, [[CALL_CHANNEL, "add", '{"a":1}'], [CALL_CHANNEL, "noop", "null"]]);
});

test("preload on() delivers events, returns an unsubscribe, rejects non-functions", () => {
  const { exposed, listeners } = loadPreload();
  const got = [];
  const off = exposed.dkit.on("tick", (d) => got.push(d));
  assert.equal(typeof off, "function");
  listeners[EVENT_CHANNEL]({}, "tick", 1);
  listeners[EVENT_CHANNEL]({}, "other", 2);
  off();
  listeners[EVENT_CHANNEL]({}, "tick", 3);
  assert.deepEqual(got, [1]);
  assert.throws(() => exposed.dkit.on("x", null), TypeError);
});
