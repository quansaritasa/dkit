// node --test hosts/electron/test
"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const { Router, attach, emitter, resolve, url, dkitWebDir } = require("../main.cjs");

test("router calls, errors, JSON both ways", async () => {
  const r = new Router().handle("add", ({ a, b }) => a + b).handle("fail", () => { throw new Error("text is empty"); });
  assert.equal(await r.call("add", '{"a":2,"b":3}'), "5");
  r.handle("noop", (a) => a);
  assert.equal(await r.call("noop", "   "), "null");
  await assert.rejects(r.call("fail", "{}"), /text is empty/);
  await assert.rejects(r.call("nope", "null"), /unknown method "nope"/);
  await assert.rejects(r.call("add", "{bad"), /bad arguments/);
  assert.throws(() => r.handle("add", () => 1), /duplicate route/);
  assert.deepEqual(r.names(), ["add", "fail", "noop"]);
});

test("attach registers the call channel and emitter sends events", async () => {
  const handlers = {};
  const ipc = { handle: (ch, fn) => { handlers[ch] = fn; }, removeHandler: (ch) => { delete handlers[ch]; } };
  const r = new Router().handle("echo", (x) => x);
  const off = attach(r, ipc);
  assert.equal(await handlers["dkit:call"]({}, "echo", '{"k":1}'), '{"k":1}');
  off();
  assert.equal(handlers["dkit:call"], undefined);
  const sent = [];
  emitter({ send: (...a) => sent.push(a), isDestroyed: () => false })("items:changed", 3);
  assert.deepEqual(sent, [["dkit:event", "items:changed", 3]]);
});

test("app:// paths map to app and kit dirs, no traversal", () => {
  const dirs = { appDir: "/app/web", dkitDir: "/dkit/web" };
  assert.equal(resolve("/", dirs), path.resolve("/app/web/index.html"));
  assert.equal(resolve("/app.js", dirs), path.resolve("/app/web/app.js"));
  assert.equal(resolve("/kit/kit.css", dirs), path.resolve("/dkit/web/kit.css"));
  assert.equal(resolve("/kit/css/tokens.css", dirs), path.resolve("/dkit/web/css/tokens.css"));
  assert.equal(resolve("/../secret", dirs), null);
  assert.equal(resolve("/kit/..%2F..%2Fetc/passwd", dirs), null);
  assert.equal(resolve("/kit/", dirs), null);
  assert.equal(resolve("/%E0%A4%A", dirs), null);
  assert.equal(url("gallery.html"), "app://local/gallery.html");
  assert.equal(path.basename(dkitWebDir()), "web");
});
