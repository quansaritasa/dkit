// Packs the templates into a temp folder, scaffolds each one, and checks nothing still points into the repo.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const PKG = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "create-dkit-"));
const CLI = path.join(tmp, "pkg", "index.js");
fs.mkdirSync(path.join(tmp, "pkg"));
fs.copyFileSync(path.join(PKG, "index.js"), CLI);
fs.writeFileSync(path.join(tmp, "pkg", "package.json"), '{"type":"module"}');
execFileSync("node", [path.join(PKG, "pack.js"), path.join(tmp, "pkg", "templates")]);
test.after(() => fs.rmSync(tmp, { recursive: true, force: true }));

function scaffold(template) {
  const dir = path.join(tmp, "My App " + template);
  execFileSync("node", [CLI, dir, "--template", template], { stdio: "pipe" });
  const files = fs.readdirSync(dir, { recursive: true }).filter((f) => fs.statSync(path.join(dir, f)).isFile());
  const read = (f) => fs.readFileSync(path.join(dir, f), "utf8");
  for (const f of files) {
    if (!/\.(js|cjs|jsx|json|go|mod|html)$/.test(f)) continue;
    assert.doesNotMatch(read(f), /\.\.\/\.\.\/|file:\.\.|In-repo only/, `${template}/${f} still points into the repo`);
  }
  return { files, read };
}

test("wails: no gallery, no replace into the repo, module renamed", () => {
  const { files, read } = scaffold("wails");
  assert.ok(!files.some((f) => f.includes("gallery")));
  assert.doesNotMatch(read("web/index.html"), /gallery/i, "links to the gallery it left out");
  assert.match(read("go.mod"), /^module example\.com\/my-app-wails$/m);
  assert.match(read("desktop/go.mod"), /replace example\.com\/my-app-wails => \.\.\//);
  assert.match(read("cmd/web/main.go"), /myapp "example\.com\/my-app-wails"/);
  const latest = execFileSync("git", ["tag", "-l", "v*", "--sort=-v:refname"], { cwd: PKG, encoding: "utf8" }).split("\n")[0];
  assert.match(read("go.mod"), new RegExp("github.com/quansaritasa/dkit " + latest.replaceAll(".", "\\.") + "$", "m"));
});

test("electron: requires the published host packages", () => {
  const { read } = scaffold("electron");
  const p = JSON.parse(read("package.json"));
  assert.equal(p.name, "my-app-electron");
  assert.ok(p.dependencies["@quansaritasa/dkit"] && p.dependencies["@quansaritasa/dkit-electron"]);
  assert.match(read("main.cjs"), /const dkit = require\("@quansaritasa\/dkit-electron"\);/);
  assert.match(read("main.cjs"), /require\.resolve\("@quansaritasa\/dkit-electron\/preload\.cjs"\)/);
});

test("vite-react: depends on the published kit", () => {
  const { read } = scaffold("vite-react");
  assert.match(JSON.parse(read("package.json")).dependencies["@quansaritasa/dkit"], /^\^\d/);
});

test("refuses a folder that is not empty", () => {
  const dir = path.join(tmp, "taken");
  fs.mkdirSync(dir);
  fs.writeFileSync(path.join(dir, "x"), "");
  assert.throws(() => execFileSync("node", [CLI, dir, "-t", "wails"], { stdio: "pipe" }), /not empty/);
});
