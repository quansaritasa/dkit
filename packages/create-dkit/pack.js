// Copies the repo's starter templates into ./templates, rewritten to work outside the repo:
// in-repo paths become the published packages and Go modules. Runs on npm pack / publish.
//   node pack.js [outDir]
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const REPO = path.resolve(HERE, "..", "..");
const OUT = path.resolve(process.argv[2] || path.join(HERE, "templates"));
const version = (rel) => JSON.parse(fs.readFileSync(path.join(REPO, rel, "package.json"), "utf8")).version;
const KIT = "^" + version("web");
const HOST = "^" + version("hosts/electron");
function tag(pattern) {
  const t = execFileSync("git", ["tag", "-l", pattern, "--sort=-v:refname"], { cwd: REPO, encoding: "utf8" }).split("\n")[0];
  if (!t) throw new Error(`no git tag matches ${pattern}: fetch tags first`);
  return t;
}
const GO_KIT = tag("v*");
const GO_WAILS = tag("go/kitwails/v*").split("/").pop();

// Per template: files left out (repo-only), and edits by relative path.
const TEMPLATES = {
  wails: {
    skip: (f) => /^web\/gallery/.test(f),
    edit: {
      "go.mod": dropInRepo,
      "desktop/go.mod": dropInRepo,
      "web/index.html": (s) => s.replace(/<a [^>]*href="\/gallery\.html"[^>]*>Gallery<\/a>/, ""),
    },
  },
  electron: {
    skip: () => false,
    edit: {
      "main.cjs": (s) => s.replace(/^(.*?= ).+?; \/\/ copied app: (.+)$/gm, "$1$2;"),
      "package.json": (s) => json(s, (p) => { p.dependencies = { "@quansaritasa/dkit": KIT, "@quansaritasa/dkit-electron": HOST }; }),
    },
  },
  "vite-react": {
    skip: () => false,
    edit: { "package.json": (s) => json(s, (p) => { p.dependencies["@quansaritasa/dkit"] = KIT; }) },
  },
};

// dropInRepo removes the trailing "In-repo only" replace directives from a go.mod and pins the latest release tags.
function dropInRepo(s) {
  return s.replace(/\n\/\/ In-repo only[\s\S]*$/, "\n")
    .replace(/(github\.com\/quansaritasa\/dkit) v\S+/, "$1 " + GO_KIT)
    .replace(/(github\.com\/quansaritasa\/dkit\/go\/kitwails) v\S+/, "$1 " + GO_WAILS);
}

function json(s, fn) {
  const p = JSON.parse(s);
  fn(p);
  return JSON.stringify(p, null, 2) + "\n";
}

fs.rmSync(OUT, { recursive: true, force: true });
for (const [name, t] of Object.entries(TEMPLATES)) {
  const src = path.join(REPO, "templates", name);
  const files = execFileSync("git", ["ls-files"], { cwd: src, encoding: "utf8" }).split("\n").filter(Boolean);
  for (const f of files) {
    if (t.skip(f)) continue;
    const dst = path.join(OUT, name, f === ".gitignore" ? "_gitignore" : f);
    fs.mkdirSync(path.dirname(dst), { recursive: true });
    const edit = t.edit[f];
    if (edit) fs.writeFileSync(dst, edit(fs.readFileSync(path.join(src, f), "utf8")));
    else fs.copyFileSync(path.join(src, f), dst);
  }
}
console.log("templates written to " + OUT);
