// scatter.js — scatter plot.
import { PAD, color, svg, ticks } from "./shared.js";
import { hideTip, showTip } from "./tooltip.js";

// ---- scatter ----
export function drawScatter(ctx, root, W, H, series, s, fmt, axisFmt) {
  const { plot, tip } = ctx;
  const all = series.flatMap((x) => (x.data || []).filter((p) => p && Number.isFinite(p.x) && Number.isFinite(p.y)));
  if (!all.length) return;
  let xLo = typeof s.xMin === "number" ? s.xMin : Infinity, xHi = -Infinity, yLo = typeof s.yMin === "number" ? s.yMin : Infinity, yHi = -Infinity;
  for (const p of all) { if (p.x < xLo) xLo = p.x; if (p.x > xHi) xHi = p.x; if (p.y < yLo) yLo = p.y; if (p.y > yHi) yHi = p.y; }
  const xt = ticks(xLo, xHi, 5);
  const yt = ticks(yLo, yHi, 5);
  const yw = Math.max(...yt.map((t) => axisFmt(t).length)) * 6.6 + 10;
  const x0 = PAD.left + yw, x1 = W - PAD.right, y0 = PAD.top, y1 = H - PAD.bottom;
  const sx = (v) => x0 + ((v - xt[0]) / (xt[xt.length - 1] - xt[0])) * (x1 - x0);
  const sy = (v) => y1 - ((v - yt[0]) / (yt[yt.length - 1] - yt[0])) * (y1 - y0);
  const g = svg("g", { class: "k-chart-grid" }), ax = svg("g", { class: "k-chart-axis" });
  yt.forEach((t) => { g.append(svg("line", { x1: x0, x2: x1, y1: sy(t), y2: sy(t) })); ax.append(svg("text", { x: x0 - 8, y: sy(t) + 4, "text-anchor": "end" }, document.createTextNode(axisFmt(t)))); });
  xt.forEach((t) => ax.append(svg("text", { x: sx(t), y: H - 6, "text-anchor": "middle" }, document.createTextNode(axisFmt(t)))));
  root.append(g, ax);
  const flat = [];
  series.forEach((x) => (x.data || []).forEach((p) => {
    if (!p || !Number.isFinite(p.x) || !Number.isFinite(p.y)) return;
    const c = svg("circle", { class: "k-chart-dot", cx: sx(p.x), cy: sy(p.y), r: 5, fill: color(x.slot), style: "animation:k-fade .4s both" });
    root.append(c);
    flat.push({ c, p, x });
  }));
  // nearest point within 24px: nobody has to hit an 8px dot
  const hit = svg("rect", { class: "k-chart-hit", x: x0, y: y0, width: Math.max(0, x1 - x0), height: Math.max(0, y1 - y0) });
  root.append(hit);
  let last = null;
  hit.addEventListener("pointermove", (e) => {
    const r = root.getBoundingClientRect();
    if (!r.width || !r.height) return;
    const px = ((e.clientX - r.left) / r.width) * W, py = ((e.clientY - r.top) / r.height) * H;
    let best = null, bd = 24 * 24;
    flat.forEach((f) => { const d = (sx(f.p.x) - px) ** 2 + (sy(f.p.y) - py) ** 2; if (d < bd) { bd = d; best = f; } });
    if (last && last !== best) last.c.setAttribute("r", 5);
    last = best;
    if (!best) return hideTip(tip);
    best.c.setAttribute("r", 7);
    showTip(tip, plot, (sx(best.p.x) / W) * r.width, (sy(best.p.y) / H) * r.height, best.x.name, [{ name: s.xLabel || "x", value: fmt(best.p.x), color: color(best.x.slot) }, { name: s.yLabel || "y", value: fmt(best.p.y), color: color(best.x.slot) }]);
  });
  hit.addEventListener("pointerleave", () => { if (last) last.c.setAttribute("r", 5); hideTip(tip); });
}
