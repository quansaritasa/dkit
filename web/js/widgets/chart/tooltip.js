// tooltip.js — chart tooltip and pointer hover.
import { el } from "../../base/dom.js";

export function tipRows(rows) {
  return rows.map((r) => el("div", { className: "k-chart-tip-row" },
    el("span", { className: "k-chart-key " + (r.line ? "k-chart-key-line" : ""), style: "background:" + r.color }),
    el("span", { textContent: r.name }), el("b", { textContent: r.value })));
}
export function showTip(tip, host, x, y, title, rows) {
  tip.replaceChildren(title != null ? el("div", { className: "k-chart-tip-title", textContent: title }) : "", ...tipRows(rows));
  tip.setAttribute("data-show", "");
  const hw = host.clientWidth, tw = tip.offsetWidth, th = tip.offsetHeight;
  tip.style.left = (x + 14 + tw > hw ? Math.max(0, x - 14 - tw) : x + 14) + "px";
  tip.style.top = Math.max(0, y - th - 10) + "px";
}
export const hideTip = (tip) => tip.removeAttribute("data-show");

export function hoverTip({ plot, tip }, node, rowsFn) {
  node.addEventListener("pointermove", (e) => {
    const r = plot.getBoundingClientRect();
    const [title, rows] = rowsFn(e);
    showTip(tip, plot, e.clientX - r.left, e.clientY - r.top, title, rows);
  });
  node.addEventListener("pointerleave", () => hideTip(tip));
}
