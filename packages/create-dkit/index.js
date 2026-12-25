#!/usr/bin/env node
// npm create dkit@latest [dir] [-- --template wails|electron|vite-react]
import fs from "node:fs";
import path from "node:path";
import readline from "node:readline/promises";
import { fileURLToPath } from "node:url";

const TEMPLATES_DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), "templates");
const TEMPLATES = {
  wails: { about: "Go backend, native desktop window (Wails v3)", run: ["go mod tidy && go run ./cmd/web", "cd desktop && go mod tidy && go run ."] },
  electron: { about: "Node backend, Electron window", run: ["npm install", "npm start"] },
  "vite-react": { about: "React on Vite, dkit for the look", run: ["npm install", "npm run dev"] },
};

function parse(argv) {
  const out = { dir: "", template: "" };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "-t" || a === "--template") out.template = argv[++i] || "";
    else if (a.startsWith("--template=")) out.template = a.slice(11);
    else if (a === "-h" || a === "--help") out.help = true;
    else if (!a.startsWith("-") && !out.dir) out.dir = a;
  }
  return out;
}

async function ask(rl, question, fallback) {
  if (!rl) return fallback;
  return (await rl.question(`${question} (${fallback}): `)).trim() || fallback;
}

async function main() {
  const opts = parse(process.argv.slice(2));
  const names = Object.keys(TEMPLATES);
  if (opts.help) {
    console.log("Usage: npm create dkit@latest [dir] -- --template <" + names.join("|") + ">");
    return;
  }
  const rl = process.stdin.isTTY ? readline.createInterface({ input: process.stdin, output: process.stdout }) : null;
  try {
    const dir = opts.dir || (await ask(rl, "Project folder", "dkit-app"));
    let template = opts.template;
    if (!template) {
      names.forEach((n, i) => console.log(`  ${i + 1}. ${n.padEnd(11)} ${TEMPLATES[n].about}`));
      const pick = await ask(rl, "Template", "1");
      template = names[Number(pick) - 1] || pick;
    }
    if (!TEMPLATES[template]) throw new Error(`unknown template "${template}": pick one of ${names.join(", ")}`);
    create(path.resolve(dir), template);
    console.log(`\nDone. Next:\n  cd ${dir}\n` + TEMPLATES[template].run.map((c) => "  " + c).join("\n"));
  } finally {
    rl?.close();
  }
}

// create copies the template into target and renames the app after the folder.
export function create(target, template) {
  if (fs.existsSync(target) && fs.readdirSync(target).length) throw new Error(`${target} is not empty`);
  const name = path.basename(target).toLowerCase().replace(/[^a-z0-9-]+/g, "-").replace(/^-+|-+$/g, "") || "dkit-app";
  fs.cpSync(path.join(TEMPLATES_DIR, template), target, { recursive: true });
  const ignore = path.join(target, "_gitignore");
  if (fs.existsSync(ignore)) fs.renameSync(ignore, path.join(target, ".gitignore"));
  const pkg = path.join(target, "package.json");
  if (fs.existsSync(pkg)) {
    const p = JSON.parse(fs.readFileSync(pkg, "utf8"));
    Object.assign(p, { name, version: "0.1.0" });
    fs.writeFileSync(pkg, JSON.stringify(p, null, 2) + "\n");
  }
  for (const f of fs.readdirSync(target, { recursive: true })) {
    if (!/(\.go|go\.mod)$/.test(f)) continue;
    const file = path.join(target, f);
    fs.writeFileSync(file, fs.readFileSync(file, "utf8").replaceAll("example.com/myapp", "example.com/" + name));
  }
}

if (process.argv[1] && fs.realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((e) => {
    console.error("create-dkit: " + e.message);
    process.exit(1);
  });
}
