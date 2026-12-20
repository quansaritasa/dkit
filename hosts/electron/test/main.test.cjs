// node --test hosts/electron/test
"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { Router, attach, emitter, serve, resolve, url, dkitWebDir } = require("../main.cjs");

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
  assert.equal(await handlers["dkit:call"]({ senderFrame: { url: "app://local/" } }, "echo", '{"k":1}'), '{"k":1}');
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
  assert.equal(resolve("/index.html%00.js", dirs), null);
  assert.equal(resolve("/kit/css/", dirs), null);
  assert.equal(resolve("/..config.json", dirs), path.resolve("/app/web/..config.json"));
  assert.equal(resolve("/%6bit/kit.css", dirs), path.resolve("/dkit/web/kit.css"));
  assert.equal(url("gallery.html"), "app://local/gallery.html");
  assert.equal(path.basename(dkitWebDir()), "web");
});

test("security: senderFrame origin check, symlink escape blocked, directory blocked, JSON event normalization", async () => {
  const handlers = {};
  const ipc = { handle: (ch, fn) => { handlers[ch] = fn; }, removeHandler: (ch) => { delete handlers[ch]; } };
  const r = new Router().handle("echo", (x) => x).handle("badOut", () => () => {});
  attach(r, ipc);
  await assert.rejects(handlers["dkit:call"]({ senderFrame: { url: "https://evil.example/" } }, "echo", "1"), /unauthorized sender/);
  await assert.rejects(handlers["dkit:call"]({}, "echo", "1"), /unauthorized sender/);
  await assert.rejects(handlers["dkit:call"]({ senderFrame: null }, "echo", "1"), /unauthorized sender/);
  await assert.rejects(handlers["dkit:call"]({ senderFrame: { url: "" } }, "echo", "1"), /unauthorized sender/);
  assert.equal(await handlers["dkit:call"]({ senderFrame: { url: "app://local/index.html" } }, "echo", "1"), "1");
  await assert.rejects(r.call("badOut", "null"), /encode failed/);

  const sent = [];
  emitter({ send: (...a) => sent.push(a), isDestroyed: () => false })("ev", { d: new Date("2026-01-01T00:00:00Z") });
  assert.equal(sent[0][2].d, "2026-01-01T00:00:00.000Z");

  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "dkit-electron-"));
  const appDir = path.join(tmp, "app");
  const dkitDir = path.join(tmp, "dkit");
  const outside = path.join(tmp, "secret.txt");
  fs.mkdirSync(path.join(appDir, "sub"), { recursive: true });
  fs.mkdirSync(dkitDir, { recursive: true });
  fs.writeFileSync(path.join(appDir, "index.html"), "<h1>ok</h1>");
  fs.writeFileSync(path.join(appDir, "..config.json"), "{}");
  fs.writeFileSync(path.join(dkitDir, "kit.css"), "body{}");
  fs.writeFileSync(outside, "top-secret");
  fs.symlinkSync(outside, path.join(appDir, "leak.txt"));
  let handler;
  serve({ handle: (_s, fn) => { handler = fn; } }, { fetch: async () => new Response("ok") }, { appDir, dkitDir });
  assert.equal((await handler(new Request("app://local/"))).status, 200);
  assert.equal((await handler(new Request("app://local/"))).headers.get("x-content-type-options"), "nosniff");
  assert.equal((await handler(new Request("app://local/..config.json"))).status, 200);
  assert.equal((await handler(new Request("app://local/%6bit/kit.css"))).status, 200);
  const headRes = await handler(new Request("app://local/", { method: "HEAD" }));
  assert.equal(headRes.status, 200);
  assert.equal(await headRes.text(), "");
  assert.equal((await handler(new Request("app://local:9999/"))).status, 404);
  assert.equal((await handler(new Request("app://local/leak.txt"))).status, 404);
  assert.equal((await handler(new Request("app://local/sub"))).status, 404);
  assert.equal((await handler(new Request("app://evil/index.html"))).status, 404);
  assert.equal((await handler(new Request("app://local/", { method: "POST" }))).status, 405);
  fs.rmSync(tmp, { recursive: true, force: true });
});
