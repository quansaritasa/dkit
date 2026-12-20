// dialogwin.js — makes a dialog() movable (drag the title) and max/min-able (title button).
import { el, icon, iconBtn } from "../base/dom.js";

// windowize(d, title) -> the title row; d gets `k-dialog-win`, its offset lives in --k-dx / --k-dy.
export function windowize(d, title) {
  d.classList.add("k-dialog-win");
  let x = 0, y = 0;
  const grip = el("span", { className: "k-dialog-grip", textContent: title });
  const toggle = iconBtn("flat xs", "maximize", "Maximize", { attrs: { "data-tip": "Maximize", "data-tip-pos": "bottom" } });
  toggle.onclick = () => {
    const max = d.classList.toggle("k-dialog-max");
    toggle.dataset.tip = toggle.ariaLabel = max ? "Restore" : "Maximize";
    toggle.replaceChildren(icon(max ? "restore" : "maximize"));
  };
  grip.onpointerdown = (e) => {
    if (d.classList.contains("k-dialog-max") || e.button) return;
    const r = d.getBoundingClientRect();
    const minX = 40 - r.right + x, maxX = innerWidth - 40 - r.left + x;
    const minY = -r.top + y, maxY = innerHeight - 40 - r.top + y;
    const sx = e.clientX - x, sy = e.clientY - y;
    grip.setPointerCapture(e.pointerId);
    const end = () => { grip.onpointermove = grip.onpointerup = grip.onpointercancel = grip.onlostpointercapture = null; };
    grip.onpointermove = (m) => {
      x = Math.max(minX, Math.min(maxX, m.clientX - sx));
      y = Math.max(minY, Math.min(maxY, m.clientY - sy));
      d.style.setProperty("--k-dx", x + "px"); d.style.setProperty("--k-dy", y + "px");
    };
    grip.onpointerup = grip.onpointercancel = grip.onlostpointercapture = end;
  };
  return el("div", { className: "k-dialog-title k-dialog-bar" }, grip, toggle);
}
