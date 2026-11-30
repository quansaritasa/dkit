// chart.js — dependency-free SVG charts: line, area, bar, stacked, hbar, donut, pie, scatter, sparkline.
// Colors are CSS vars (--k-chart-1..8), so a theme switch recolors without re-render.
// Rules baked in: one y-axis, fixed color order (series i -> slot i, or series.slot), legend for ≥ 2 series,
// tooltip on hover, table view for accessibility, 2px lines, 4px rounded bar ends, 2px gaps between fills.
import { el } from "./core.js";
import { table } from "./controls.js";

// ---------- Config ----------
const NS = "http://www.w3.org/2000/svg";
const SLOTS = 8;
const PAD = { top: 10, right: 12, bottom: 24, left: 8 };
const color = (slot) => `var(--k-chart-${((((Number(slot) || 0) % SLOTS) + SLOTS) % SLOTS) + 1})`;

const svg = (tag, attrs = {}, ...kids) => {
  const n = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) if (v != null) n.setAttribute(k, v);
  for (const k of kids) if (k) n.append(k);
  return n;
};

// nice ticks: 0, 25, 50 … covering [lo, hi]
function ticks(lo, hi, count = 5) {
  if (lo > hi) [lo, hi] = [hi, lo];
  if (lo === hi) { hi = lo + 1; }
  const span = hi - lo, raw = span / count, mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => span / s <= count) || 10 * mag;
  const start = Math.floor(lo / step) * step, out = [];
  for (let v = start; v <= hi + step * 1e-9; v += step) out.push(+v.toFixed(10));
  if (out[out.length - 1] < hi) out.push(+(out[out.length - 1] + step).toFixed(10));
  return out;
}

const compact = new Intl.NumberFormat(undefined, { notation: "compact", maximumFractionDigits: 1 });
const full = new Intl.NumberFormat();

// rounded-end bar path: only the end away from the baseline is rounded
function barPath(x, y, w, h, r, dir) {
  r = Math.max(0, Math.min(r, w / 2, Math.abs(h) / 2));
  if (dir === "up") return `M${x},${y + h}V${y + r}Q${x},${y} ${x + r},${y}H${x + w - r}Q${x + w},${y} ${x + w},${y + r}V${y + h}Z`;
  if (dir === "down") return `M${x},${y}V${y + h - r}Q${x},${y + h} ${x + r},${y + h}H${x + w - r}Q${x + w},${y + h} ${x + w},${y + h - r}V${y}Z`;
  if (dir === "left") return `M${x + w},${y}H${x + r}Q${x},${y} ${x},${y + r}V${y + h - r}Q${x},${y + h} ${x + r},${y + h}H${x + w}Z`;
  return `M${x},${y}H${x + w - r}Q${x + w},${y} ${x + w},${y + r}V${y + h - r}Q${x + w},${y + h} ${x + w - r},${y + h}H${x}Z`; // right
}
const plainRect = (x, y, w, h) => `M${x},${y}h${w}v${h}h${-w}Z`;

function arc(cx, cy, r0, r1, a0, a1) {
  const p = (r, a) => [cx + r * Math.sin(a), cy - r * Math.cos(a)];
  const large = a1 - a0 > Math.PI ? 1 : 0;
  const [x0, y0] = p(r1, a0), [x1, y1] = p(r1, a1);
  if (r0 <= 0) return `M${cx},${cy}L${x0},${y0}A${r1},${r1} 0 ${large} 1 ${x1},${y1}Z`;
  const [x2, y2] = p(r0, a1), [x3, y3] = p(r0, a0);
  return `M${x0},${y0}A${r1},${r1} 0 ${large} 1 ${x1},${y1}L${x2},${y2}A${r0},${r0} 0 ${large} 0 ${x3},${y3}Z`;
}

// ---------- Tooltip ----------
function tipRows(rows) {
  return rows.map((r) => el("div", { className: "k-chart-tip-row" },
    el("span", { className: "k-chart-key " + (r.line ? "k-chart-key-line" : ""), style: "background:" + r.color }),
    el("span", { textContent: r.name }), el("b", { textContent: r.value })));
}
function showTip(tip, host, x, y, title, rows) {
  tip.replaceChildren(title != null ? el("div", { className: "k-chart-tip-title", textContent: title }) : "", ...tipRows(rows));
  tip.setAttribute("data-show", "");
  const hw = host.clientWidth, tw = tip.offsetWidth, th = tip.offsetHeight;
  tip.style.left = (x + 14 + tw > hw ? Math.max(0, x - 14 - tw) : x + 14) + "px";
  tip.style.top = Math.max(0, y - th - 10) + "px";
}
const hideTip = (tip) => tip.removeAttribute("data-show");

// ---------- Public API ----------
// chart(target, spec) -> { el, update(spec), destroy() }
// spec: { type, labels, series: [{ name, data, slot }], height, format(v), yMin, table, legend, title, center: { value, label } }
//   line | area | bar | stacked | hbar: labels[] + series[].data[] (numbers)
//   donut | pie: series: [{ name, value, slot }]
//   scatter: series: [{ name, data: [{ x, y }] }]  (≤ 3 series recommended: past that colors stop being distinguishable)
export function chart(target, spec) {
  const host = typeof target === "string" ? document.querySelector(target) : target;
  if (!host) throw new Error("kit.chart: target not found");
  host.classList.add("k-chart");
  let current = { ...spec };
  const hidden = new Set();
  const legendBox = el("div", { className: "k-chart-legend" });
  const plot = el("div", { style: "position:relative" });
  const tip = el("div", { className: "k-chart-tip", role: "status" });
  const tableBox = el("details", { className: "k-chart-table" }, el("summary", { textContent: "Table" }));
  host.replaceChildren(legendBox, plot, tableBox);
  plot.append(tip);

  const draw = () => {
    const s = current, type = s.type || "line";
    const fmt = s.format || ((v) => full.format(v));
    const safeFmt = (v) => (v == null ? "—" : fmt(v));
    const axisFmt = s.axisFormat || ((v) => compact.format(v));
    const W = Math.max(160, plot.clientWidth || host.clientWidth || 480), H = s.height || 240;
    const cartesian = type !== "donut" && type !== "pie";
    const series = (s.series || []).map((x, i) => ({ ...x, data: x.data || [], slot: x.slot ?? i, i }));
    const visible = series.filter((x) => !hidden.has(x.i));
    plot.querySelectorAll("svg").forEach((n) => n.remove());
    const root = svg("svg", { viewBox: `0 0 ${W} ${H}`, height: H, role: "img", "aria-label": s.title || type + " chart" });
    plot.prepend(root);

    // legend: ≥ 2 series (or any donut/pie), clickable to hide/show
    const showLegend = s.legend ?? (series.length >= 2 || !cartesian);
    legendBox.hidden = !showLegend;
    if (showLegend) {
      legendBox.replaceChildren(...series.map((x) => {
        const b = el("button", { type: "button", className: "k-chart-legend-item", attrs: { "aria-pressed": String(!hidden.has(x.i)) } },
          el("span", { className: "k-chart-key " + (type === "line" || type === "scatter" ? "k-chart-key-line" : ""), style: "background:" + color(x.slot) }),
          x.name + (cartesian ? "" : " · " + safeFmt(x.value)));
        b.onclick = () => { hidden.has(x.i) ? hidden.delete(x.i) : hidden.add(x.i); if (hidden.size === series.length) hidden.delete(x.i); draw(); };
        return b;
      }));
    }

    // table view (accessibility + values without hovering)
    tableBox.hidden = s.table === false;
    if (s.table !== false) {
      let cols, rows;
      if (!cartesian) { cols = [{ key: "name", label: "Series" }, { key: "value", label: "Value", num: true, format: safeFmt }]; rows = series.map((x) => ({ name: x.name, value: x.value })); }
      else if (type === "scatter") { cols = [{ key: "s", label: "Series" }, { key: "x", label: s.xLabel || "x", num: true, format: safeFmt }, { key: "y", label: s.yLabel || "y", num: true, format: safeFmt }]; rows = series.flatMap((x) => x.data.map((p) => ({ s: x.name, ...p }))); }
      else { cols = [{ key: "label", label: s.xLabel || "" }, ...series.map((x, i) => ({ key: "s" + i, label: x.name, num: true, format: safeFmt }))]; rows = (s.labels || []).map((l, j) => Object.fromEntries([["label", l], ...series.map((x, i) => ["s" + i, x.data[j]])])); }
      tableBox.replaceChildren(tableBox.firstChild, table(cols, rows, { variants: "compact striped" }));
    }

    if (!cartesian) return drawRound(root, W, H, visible, s, fmt);
    if (type === "scatter") return drawScatter(root, W, H, visible, s, fmt, axisFmt);
    return drawCartesian(root, W, H, visible, s, type, fmt, axisFmt);
  };

  // ---- line / area / bar / stacked / hbar ----
  function drawCartesian(root, W, H, series, s, type, fmt, axisFmt) {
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

  // ---- donut / pie ----
  function drawRound(root, W, H, series, s, fmt) {
    const sum = series.reduce((a, x) => a + Math.max(0, x.value || 0), 0);
    const total = sum || 1;
    const R = Math.min(W, H) / 2 - 4, cx = W / 2, cy = H / 2, r0 = s.type === "pie" ? 0 : R * 0.62;
    let a = 0;
    series.forEach((x, k) => {
      const v = Math.max(0, x.value || 0), b = a + (v / total) * Math.PI * 2;
      if (v > 0) {
        const p = svg("path", { class: "k-chart-slice", d: arc(cx, cy, r0, R, a, Math.min(b, a + Math.PI * 2 - 1e-4)), fill: color(x.slot), style: `animation:k-fade .4s ${k * 60}ms both` });
        hover(p, () => [null, [{ name: x.name, value: fmt(v) + " · " + Math.round((v / total) * 100) + "%", color: color(x.slot) }]]);
        root.append(p);
      }
      a = b;
    });
    if (r0 && s.center !== false) {
      const c = s.center || { value: fmt(sum), label: "Total" };
      root.append(svg("text", { class: "k-chart-center", x: cx, y: cy + (c.label ? 2 : 8), "text-anchor": "middle" }, document.createTextNode(String(c.value))));
      if (c.label) root.append(svg("text", { class: "k-chart-center-sub", x: cx, y: cy + 20, "text-anchor": "middle" }, document.createTextNode(c.label)));
    }
  }

  // ---- scatter ----
  function drawScatter(root, W, H, series, s, fmt, axisFmt) {
    const all = series.flatMap((x) => x.data || []);
    if (!all.length) return;
    const xt = ticks(Math.min(...all.map((p) => p.x), s.xMin ?? Infinity), Math.max(...all.map((p) => p.x)), 5);
    const yt = ticks(Math.min(...all.map((p) => p.y), s.yMin ?? Infinity), Math.max(...all.map((p) => p.y)), 5);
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

  function hover(node, rowsFn) {
    node.addEventListener("pointermove", (e) => {
      const r = plot.getBoundingClientRect();
      const [title, rows] = rowsFn(e);
      showTip(tip, plot, e.clientX - r.left, e.clientY - r.top, title, rows);
    });
    node.addEventListener("pointerleave", () => hideTip(tip));
  }

  draw();
  let lastW = plot.clientWidth;
  const ro = new ResizeObserver(() => { if (Math.abs(plot.clientWidth - lastW) > 2) { lastW = plot.clientWidth; host.setAttribute("data-static", ""); draw(); } });
  ro.observe(plot);
  return {
    el: host,
    update(next) {
      current = { ...current, ...next };
      const len = (current.series || []).length;
      for (const i of [...hidden]) if (i >= len) hidden.delete(i);
      draw();
    },
    destroy() { ro.disconnect(); host.replaceChildren(); },
  };
}

// sparkline(data, { slot, width, height, area }) -> <svg class="k-spark">: tiny trend line for tables and stat tiles.
export function sparkline(data, { slot = 0, width = 96, height = 26, area = false } = {}) {
  const vals = (data || []).filter((v) => v != null);
  if (!vals.length) return svg("svg", { class: "k-spark", viewBox: `0 0 ${width} ${height}`, width, height, role: "img", "aria-label": "empty trend" });
  const lo = Math.min(...vals), hi = Math.max(...vals), span = hi - lo || 1;
  const sx = (j) => 1 + (j / Math.max(1, data.length - 1)) * (width - 2), sy = (v) => height - 2 - ((v - lo) / span) * (height - 4);
  const pts = data.map((v, j) => (v == null ? null : [sx(j), sy(v)])).filter(Boolean);
  const d = "M" + pts.map((p) => p.join(",")).join("L");
  const last = pts[pts.length - 1];
  const root = svg("svg", { class: "k-spark", viewBox: `0 0 ${width} ${height}`, width, height, role: "img", "aria-label": `trend from ${vals[0]} to ${vals[vals.length - 1]}` });
  if (area) root.append(svg("path", { d: d + `L${last[0]},${height}L${pts[0][0]},${height}Z`, fill: color(slot), opacity: ".15", stroke: "none" }));
  root.append(svg("path", { d, stroke: color(slot) }), svg("circle", { cx: last[0], cy: last[1], r: 2.2, fill: color(slot) }));
  return root;
}
