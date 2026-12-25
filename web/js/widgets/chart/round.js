// round.js — donut and pie plots.
import { arc, color, svg } from "./shared.js";
import { hoverTip } from "./tooltip.js";
import { t } from "../../base/text.js";

// ---- donut / pie ----
export function drawRound(ctx, root, W, H, series, s, fmt) {
  const hover = (n, f) => hoverTip(ctx, n, f);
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
    const c = s.center || { value: fmt(sum), label: t("total") };
    root.append(svg("text", { class: "k-chart-center", x: cx, y: cy + (c.label ? 2 : 8), "text-anchor": "middle" }, document.createTextNode(String(c.value))));
    if (c.label) root.append(svg("text", { class: "k-chart-center-sub", x: cx, y: cy + 20, "text-anchor": "middle" }, document.createTextNode(c.label)));
  }
}
