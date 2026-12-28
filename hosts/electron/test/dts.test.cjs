// node --test hosts/electron/test: every member declared in index.d.ts exists in main.cjs, and the reverse.
"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const main = require("../main.cjs");

test("index.d.ts declares exactly what main.cjs exports", () => {
  const dts = fs.readFileSync(path.join(__dirname, "..", "index.d.ts"), "utf8");
  const declared = [...dts.matchAll(/^export (?:const|function|class) (\w+)/gm)].map((m) => m[1]).sort();
  assert.deepEqual(declared, Object.keys(main).sort());
});

test("index.d.ts Router declares the methods main.cjs Router has", () => {
  const dts = fs.readFileSync(path.join(__dirname, "..", "index.d.ts"), "utf8");
  const body = dts.match(/class Router \{([\s\S]*?)\n\}/)[1];
  for (const m of ["handle", "names", "call"]) {
    assert.match(body, new RegExp(`\\b${m}\\b`));
    assert.equal(typeof main.Router.prototype[m], "function");
  }
});
