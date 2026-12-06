// cartesian.js — line / area / bar / stacked / hbar plots.
import { PAD, barPath, color, plainRect, svg, ticks } from "./shared.js";
import { hideTip, hoverTip, showTip } from "./tooltip.js";

// ---- line / area / bar / stacked / hbar ----
export function drawCartesian(ctx, root, W, H, series, s, type, fmt, axisFmt) {
  const { plot, tip } = ctx;
  const hover = (n, f) => hoverTip(ctx, n, f);
  const labels = s.labels || [];
  const n = labels.length;
  const horizontal = type === "hbar";
  const stacked = type === "stacked";
  let lo = Infinity, hi = -Infinity;
  if (stacked) labels.forEach((_, j) => { let pos = 0, neg = 0; series.forEach((x) => { const v = x.data[j] || 0; v >= 0 ? (pos += v) : (neg += v); }); hi = Math.max(hi, pos); lo = Math.min(lo, neg); });
  else series.forEach((x) => x.data.forEach((v) => { if (v != null) { lo = Math.min(lo, v); hi = Math.max(hi, v); } }));
  if (!isFinite(lo)) { lo = 0; hi = 1; }
  const zeroBased = type !== "line" || s.yMin === 0;
  if (zeroBased) { lo = Math.min(0, lo); hi = Math.max(0, hi); }
  if (s.yMin != null && s.yMin !== "auto") lo = s.yMin;
  if (s.yMax != null) hi = s.yMax;
  const tk = ticks(lo, hi, horizontal ? 4 : 5);
  const vmin = tk[0], vmax = tk[tk.length - 1];

  if (horizontal) {
    const maxLen = labels.length ? Math.max(...labels.map((l) => String(l).length)) : 0;
    const labelW = Math.min(W * 0.35, maxLen * 6.6 + 10);
    const x0 = PAD.left + labelW, x1 = W - PAD.right, y0 = PAD.top, y1 = H - PAD.bottom;
    const sx = (v) => x0 + ((v - vmin) / (vmax - vmin)) * (x1 - x0);
    const band = (y1 - y0) / Math.max(1, n), barH = Math.min(28, (band * 0.7) / Math.max(1, series.length));
    const g = svg("g", { class: "k-chart-grid" }), ax = svg("g", { class: "k-chart-axis" });
    tk.forEach((t) => { g.append(svg("line", { x1: sx(t), x2: sx(t), y1: y0, y2: y1 })); ax.append(svg("text", { x: sx(t), y: H - 6, "text-anchor": "middle" }, document.createTextNode(axisFmt(t)))); });
    labels.forEach((l, j) => ax.append(svg("text", { x: x0 - 8, y: y0 + band * j + band / 2 + 4, "text-anchor": "end" }, document.createTextNode(String(l)))));
    root.append(g, ax);
    series.forEach((x, si) => x.data.forEach((v, j) => {
      if (v == null) return;
      const y = y0 + band * j + (band - barH * series.length) / 2 + si * barH;
      const a = sx(Math.min(0, v)), b = sx(Math.max(0, v));
      const p = svg("path", { class: "k-chart-hbar", d: barPath(a, y + 1, Math.max(1, b - a), Math.max(1, barH - 2), 4, v >= 0 ? "right" : "left"), fill: color(x.slot), style: `animation-delay:${j * 30}ms` });
      hover(p, (e) => [labels[j], [{ name: x.name, value: fmt(v), color: color(x.slot) }]]);
      root.append(p);
    }));
    return;
  }

  const yw = Math.max(...tk.map((t) => axisFmt(t).length)) * 6.6 + 10;
  const x0 = PAD.left + yw, x1 = W - PAD.right, y0 = PAD.top, y1 = H - PAD.bottom;
  const sy = (v) => y1 - ((v - vmin) / (vmax - vmin)) * (y1 - y0);
  const isBar = type === "bar" || stacked;
  const band = (x1 - x0) / Math.max(1, isBar ? n : n - 1 || 1);
  const sx = (j) => (isBar ? x0 + band * j + band / 2 : n === 1 ? (x0 + x1) / 2 : x0 + band * j);

  const g = svg("g", { class: "k-chart-grid" }), ax = svg("g", { class: "k-chart-axis" });
  tk.forEach((t) => { g.append(svg("line", { x1: x0, x2: x1, y1: sy(t), y2: sy(t) })); ax.append(svg("text", { x: x0 - 8, y: sy(t) + 4, "text-anchor": "end" }, document.createTextNode(axisFmt(t)))); });
  const every = Math.max(1, Math.ceil((n * 56) / (x1 - x0))); // thin x labels so they never collide
  labels.forEach((l, j) => { if (j % every === 0) ax.append(svg("text", { x: sx(j), y: H - 6, "text-anchor": "middle" }, document.createTextNode(String(l)))); });
  root.append(g, ax);

  if (isBar) {
    const inner = Math.min(band * 0.72, stacked ? 48 : 40 * series.length);
    const bw = stacked ? inner : inner / Math.max(1, series.length);
    labels.forEach((_, j) => {
      let pos = 0, neg = 0;
      const top = stacked ? series.reduce((k, x, si) => ((x.data[j] || 0) > 0 ? si : k), -1) : -1;
      series.forEach((x, si) => {
        const v = x.data[j];
        if (v == null) return;
        let a, b;
        if (stacked) { if (v >= 0) { a = pos; b = pos + v; pos = b; } else { a = neg + v; b = neg; neg = a; } }
        else { a = Math.min(0, v); b = Math.max(0, v); }
        const bx = sx(j) - inner / 2 + (stacked ? 0 : si * bw);
        const yTop = sy(b), yBot = sy(a), h = Math.max(1, yBot - yTop);
        const gap = 1; // 2px surface gap between neighbouring fills
        const w = Math.max(1, bw - (stacked ? 0 : 2));
        const d = stacked
          ? (si === top ? barPath(bx, yTop, w, Math.max(1, h - gap), 4, "up") : plainRect(bx, yTop + gap, w, Math.max(1, h - 2 * gap)))
          : barPath(bx + 1, yTop, w, h, 4, v >= 0 ? "up" : "down");
        const p = svg("path", { class: "k-chart-bar", d, fill: color(x.slot), style: `animation-delay:${j * 25}ms` });
        hover(p, () => [labels[j], stacked ? series.map((y) => ({ name: y.name, value: fmt(y.data[j] ?? 0), color: color(y.slot) })) : [{ name: x.name, value: fmt(v), color: color(x.slot) }]]);
        root.append(p);
      });
    });
    return;
  }

  // line / area
  const pts = series.map((x) => x.data.map((v, j) => (v == null ? null : [sx(j), sy(v)])));
  series.forEach((x, si) => {
    const segs = []; let cur = [];
    pts[si].forEach((p) => { if (p) cur.push(p); else if (cur.length) { segs.push(cur); cur = []; } });
    if (cur.length) segs.push(cur);
    segs.forEach((seg) => {
      const d = "M" + seg.map((p) => p.join(",")).join("L");
      if (type === "area") root.append(svg("path", { class: "k-chart-area", d: d + `L${seg[seg.length - 1][0]},${sy(Math.max(vmin, 0))}L${seg[0][0]},${sy(Math.max(vmin, 0))}Z`, fill: color(x.slot) }));
      const line = svg("path", { class: "k-chart-line", d, stroke: color(x.slot) });
      root.append(line);
      const len = line.getTotalLength ? line.getTotalLength() : 0;
      if (len) line.style.setProperty("--k-len", String(Math.ceil(len)));
      if (seg.length === 1) root.append(svg("circle", { class: "k-chart-dot", cx: seg[0][0], cy: seg[0][1], r: 4, fill: color(x.slot) }));
    });
  });
  // crosshair: snaps to the nearest x, tooltip lists every series at that x
  const cross = svg("line", { class: "k-chart-cross", y1: y0, y2: y1, visibility: "hidden" });
  const dots = svg("g");
  const hit = svg("rect", { class: "k-chart-hit", x: x0, y: y0, width: Math.max(0, x1 - x0), height: Math.max(0, y1 - y0) });
  root.append(cross, dots, hit);
  hit.addEventListener("pointermove", (e) => {
    const r = root.getBoundingClientRect();
    if (!n || !r.width || !r.height) return;
    const px = ((e.clientX - r.left) / r.width) * W;
    const j = Math.max(0, Math.min(n - 1, Math.round((px - x0) / (band || 1))));
    cross.setAttribute("x1", sx(j)); cross.setAttribute("x2", sx(j)); cross.setAttribute("visibility", "visible");
    dots.replaceChildren(...series.filter((x) => x.data[j] != null).map((x) => svg("circle", { class: "k-chart-dot", cx: sx(j), cy: sy(x.data[j]), r: 4.5, fill: color(x.slot) })));
    showTip(tip, plot, (sx(j) / W) * r.width, (y0 / H) * r.height + 20, labels[j], series.map((x) => ({ name: x.name, value: x.data[j] == null ? "—" : fmt(x.data[j]), color: color(x.slot), line: true })));
  });
  hit.addEventListener("pointerleave", () => { cross.setAttribute("visibility", "hidden"); dots.replaceChildren(); hideTip(tip); });
}
