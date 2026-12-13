// dialogwin.js — makes a dialog() movable (drag the title) and max/min-able (title button).
import { el, iconBtn } from "../base/dom.js";

// windowize(d, title) -> the title row; d gets `k-dialog-win`, its offset lives in --k-dx / --k-dy.
export function windowize(d, title) {
  d.classList.add("k-dialog-win");
  let x = 0, y = 0;
  const grip = el("span", { className: "k-dialog-grip", textContent: title });
  const toggle = iconBtn("flat xs", "maximize", "Maximize", { attrs: { "data-tip": "Maximize", "data-tip-pos": "bottom" } });
  toggle.onclick = () => {
    const max = d.classList.toggle("k-dialog-max");
    toggle.dataset.tip = toggle.ariaLabel = max ? "Restore" : "Maximize";
  };
  grip.onpointerdown = (e) => {
    if (d.classList.contains("k-dialog-max") || e.button) return;
    const sx = e.clientX - x, sy = e.clientY - y;
    grip.setPointerCapture(e.pointerId);
    grip.onpointermove = (m) => {
      x = m.clientX - sx; y = m.clientY - sy;
      d.style.setProperty("--k-dx", x + "px"); d.style.setProperty("--k-dy", y + "px");
    };
    grip.onpointerup = () => { grip.onpointermove = grip.onpointerup = null; };
  };
  return el("div", { className: "k-dialog-title k-dialog-bar" }, grip, toggle);
}
