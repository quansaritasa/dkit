import { el } from "../../base/dom.js";
import { table } from "../../controls/table.js";
import { drawCartesian } from "./cartesian.js";
import { drawRound } from "./round.js";
import { drawScatter } from "./scatter.js";
import { color, compact, full, svg } from "./shared.js";
import { t } from "../../base/text.js";

// chart.js — dependency-free SVG charts: line, area, bar, stacked, hbar, donut, pie, scatter, sparkline.
// Colors are CSS vars (--k-chart-1..8), so a theme switch recolors without re-render.
// Rules baked in: one y-axis, fixed color order (series i -> slot i, or series.slot), legend for ≥ 2 series,
// tooltip on hover, table view for accessibility, 2px lines, 4px rounded bar ends, 2px gaps between fills.

// ---------- Config ----------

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
  const tip = el("div", { className: "k-chart-tip" });
  const tableBox = el("details", { className: "k-chart-table" }, el("summary", { textContent: t("table") }));
  host.replaceChildren(legendBox, plot, tableBox);
  plot.append(tip);
  const ctx = { plot, tip };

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
    const root = svg("svg", { viewBox: `0 0 ${W} ${H}`, height: H, role: "img", "aria-label": s.title || t("chart", { type }) });
    plot.prepend(root);

    // legend: ≥ 2 series (or any donut/pie), clickable to hide/show
    const showLegend = s.legend ?? (series.length >= 2 || !cartesian);
    legendBox.hidden = !showLegend;
    if (showLegend) {
      legendBox.replaceChildren(...series.map((x) => {
        const b = el("button", { type: "button", className: "k-chart-legend-item", attrs: { "aria-pressed": String(!hidden.has(x.i)) } },
          el("span", { className: "k-chart-key " + (type === "line" || type === "scatter" ? "k-chart-key-line" : ""), style: "background:" + color(x.slot) }),
          x.name + (cartesian ? "" : " · " + safeFmt(x.value)));
        b.onclick = () => {
          hidden.has(x.i) ? hidden.delete(x.i) : hidden.add(x.i);
          if (hidden.size === series.length) hidden.delete(x.i);
          draw();
          legendBox.children[x.i]?.focus?.({ preventScroll: true });
        };
        return b;
      }));
    }

    // table view (accessibility + values without hovering)
    tableBox.hidden = s.table === false;
    if (s.table !== false) {
      let cols, rows;
      if (!cartesian) { cols = [{ key: "name", label: t("series") }, { key: "value", label: t("value"), num: true, format: safeFmt }]; rows = series.map((x) => ({ name: x.name, value: x.value })); }
      else if (type === "scatter") { cols = [{ key: "s", label: t("series") }, { key: "x", label: s.xLabel || "x", num: true, format: safeFmt }, { key: "y", label: s.yLabel || "y", num: true, format: safeFmt }]; rows = series.flatMap((x) => x.data.map((p) => ({ s: x.name, ...p }))); }
      else { cols = [{ key: "label", label: s.xLabel || "" }, ...series.map((x, i) => ({ key: "s" + i, label: x.name, num: true, format: safeFmt }))]; rows = (s.labels || []).map((l, j) => Object.fromEntries([["label", l], ...series.map((x, i) => ["s" + i, x.data[j]])])); }
      tableBox.replaceChildren(tableBox.firstChild, table(cols, rows, { variants: "compact striped" }));
    }

    if (!cartesian) return drawRound(ctx, root, W, H, visible, s, fmt);
    if (type === "scatter") return drawScatter(ctx, root, W, H, visible, s, fmt, axisFmt);
    return drawCartesian(ctx, root, W, H, visible, s, type, fmt, axisFmt);
  };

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
    destroy() { ro.disconnect(); host.replaceChildren(); host.classList.remove("k-chart"); host.removeAttribute("data-static"); },
  };
}

// sparkline(data, { slot, width, height, area }) -> <svg class="k-spark">: tiny trend line for tables and stat tiles.
export function sparkline(data, { slot = 0, width = 96, height = 26, area = false } = {}) {
  const vals = (data || []).filter((v) => v != null);
  if (!vals.length) return svg("svg", { class: "k-spark", viewBox: `0 0 ${width} ${height}`, width, height, role: "img", "aria-label": t("noTrend") });
  let lo = Infinity, hi = -Infinity;
  for (const v of vals) { if (v < lo) lo = v; if (v > hi) hi = v; }
  const span = hi - lo || 1;
  const sx = (j) => 1 + (j / Math.max(1, data.length - 1)) * (width - 2), sy = (v) => height - 2 - ((v - lo) / span) * (height - 4);
  const pts = data.map((v, j) => (v == null ? null : [sx(j), sy(v)])).filter(Boolean);
  const d = "M" + pts.map((p) => p.join(",")).join("L");
  const last = pts[pts.length - 1];
  const root = svg("svg", { class: "k-spark", viewBox: `0 0 ${width} ${height}`, width, height, role: "img", "aria-label": t("trend", { from: vals[0], to: vals[vals.length - 1] }) });
  if (area) root.append(svg("path", { d: d + `L${last[0]},${height}L${pts[0][0]},${height}Z`, fill: color(slot), opacity: ".15", stroke: "none" }));
  root.append(svg("path", { d, stroke: color(slot) }), svg("circle", { cx: last[0], cy: last[1], r: 2.2, fill: color(slot) }));
  return root;
}
