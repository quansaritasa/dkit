// Bench screen for dkit on iOS: 10k-row vtable + Go sieve + timed auto-scroll. Same schedule as the Flutter and RN apps.
import * as kit from "/kit/kit.js";

const APP = "dkit", ROWS = 10000, SIEVE_N = 5_000_000, SCROLL_MS = 3000;
const post = (method, args) => window.webkit.messageHandlers.dkit.postMessage({ method, args: JSON.stringify(args ?? {}) });
kit.setTransport({ name: "ios", call: async (m, a) => JSON.parse(await post(m, a)), listen: () => () => {} });

const report = (path, body) => kit.call("report", { Path: path, Body: body });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const frame = () => new Promise((r) => requestAnimationFrame(r));

function stats(d) {
  const s = [...d].sort((a, b) => a - b), at = (p) => s[Math.min(s.length - 1, Math.floor(p * s.length))];
  return { n: d.length, avg: d.reduce((a, b) => a + b, 0) / d.length, p95: at(0.95), p99: at(0.99), dropped: d.filter((x) => x > 25).length };
}

const BARS = 48, bar = (i, t) => 0.5 + 0.5 * Math.sin(t / 200 + i * 0.35);
const chart = kit.el("div", { style: "display:flex;align-items:flex-end;gap:2px;height:3rem" },
  ...Array.from({ length: BARS }, () => kit.el("div", { style: "flex:1;background:var(--k-accent, #4f7cff);border-radius:2px" })));
const drawChart = (t) => chart.childNodes.forEach((b, i) => { b.style.height = `${bar(i, t) * 100}%`; });
drawChart(0);

async function scrollTest(body) {
  const max = body.scrollHeight - body.clientHeight, deltas = [];
  let start = await frame(), last = start, now = start;
  while ((now = await frame()) - start < SCROLL_MS) {
    deltas.push(now - last);
    last = now;
    body.scrollTop = ((now - start) / SCROLL_MS) * max;
    drawChart(now);
  }
  return stats(deltas);
}

const rows = Array.from({ length: ROWS }, (_, i) => ({ id: i + 1, name: `Item #${i + 1}`, value: (i * 37) % 1000 }));
const two = (a, b) => kit.el("div", {}, kit.el("div", { textContent: a }), kit.el("small", { textContent: b, style: "opacity:.6" }));
const table = kit.vtable([
  { label: "", width: 4, render: (r) => kit.el("span", { style: `width:2.25rem;height:2.25rem;border-radius:50%;background:hsl(${(r.id * 47) % 360} 60% 55%)` }) },
  { label: "Name", render: (r) => two(r.name, `owner-${r.id % 97}`) },
  { label: "Value", width: 8, render: (r) => kit.el("div", { style: "width:100%" }, kit.el("div", { textContent: String(r.value) }),
    kit.el("div", { style: `height:.375rem;width:${r.value / 10}%;background:var(--k-accent, #4f7cff);border-radius:2px` })) },
], rows);
table.style.setProperty("--k-vtable-row", "3.5rem");
document.getElementById("host").append(chart, table);

await frame();
await frame();
await report("/ready", { app: APP });
await sleep(1000);
const t0 = performance.now();
const r = await kit.call("sieve", { N: SIEVE_N });
const computeMs = performance.now() - t0;
await sleep(500);
const frames = await scrollTest(table.querySelector(".k-vtable-body"));
document.getElementById("out").textContent = `primes ${r.count} · compute ${computeMs.toFixed(1)} ms · frames avg ${frames.avg.toFixed(1)} ms · dropped ${frames.dropped}`;
await report("/result", { app: APP, count: r.count, computeMs, innerMs: r.ms, frames });
