// usage: node summarize.mjs [sim|device]. Reads results/<mode>/raw.jsonl + sizes.txt, prints a markdown table of per-app medians.
import { readFileSync, existsSync } from "node:fs";

const med = (a) => { const s = [...a].sort((x, y) => x - y), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
const dir = `results/${process.argv[2] ?? "sim"}`;
const events = readFileSync(`${dir}/raw.jsonl`, "utf8").trim().split("\n").map((l) => JSON.parse(l));
const sizes = existsSync(`${dir}/sizes.txt`) ? Object.fromEntries(readFileSync(`${dir}/sizes.txt`, "utf8").trim().split("\n").map((l) => l.split(" "))) : {};

const runs = {};
for (const e of events) {
  const app = e.body.app, r = (runs[app] ??= []);
  if (e.path === "/launch") r.push({ launch: e.t });
  else if (r.length && !(e.path.slice(1) in r.at(-1))) r.at(-1)[e.path.slice(1)] = e; // stray pings (no launch yet, or repeats) are dropped
}
const rows = Object.entries(runs).map(([app, rs]) => {
  const ok = rs.filter((r) => r.ready && r.result);
  const f = (fn) => med(ok.map(fn));
  return [app, ok.length, f((r) => (r.ready.t - r.launch) / 1000), f((r) => r.result.body.computeMs), f((r) => r.result.body.frames.avg),
    f((r) => r.result.body.frames.p99), f((r) => r.result.body.frames.dropped), f((r) => (r.mem.body.rssKb ?? NaN) / 1024), (sizes[app] ?? 0) / 1024];
});
console.log("| App | Runs | Cold start ms | Sieve 5M ms | Frame avg ms | Frame p99 ms | Dropped | Mem MB | Bundle MB |\n|---|---|---|---|---|---|---|---|---|");
for (const r of rows) console.log(`| ${r[0]} | ${r[1]} | ${r.slice(2).map((x) => (Number.isNaN(x) ? "n/a" : x.toFixed(1))).join(" | ")} |`);
