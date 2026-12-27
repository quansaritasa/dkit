// vtable-resize.js — drag (or Left/Right on the focused grip) to resize a column. Widths are stored in rem, so they scale with zoom.
import { el } from "../../base/dom.js";
import { t } from "../../base/text.js";

const MIN = 3; // rem
const STEP = 1; // rem per arrow key

export function resizable(ctx) {
  const remPx = () => parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
  ctx.head.querySelectorAll(".k-vtable-th").forEach((th, i) => {
    if (ctx.cols[i].fixed) return;
    const grip = el("span", { className: "k-vtable-grip", attrs: { role: "separator", "aria-orientation": "vertical", "aria-label": t("resizeColumn"), tabindex: "0" } });
    const set = (rem) => ctx.setWidth(i, Math.max(MIN, rem));
    grip.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      grip.setPointerCapture(e.pointerId);
      grip.dataset.drag = "";
      const x0 = e.clientX, w0 = th.getBoundingClientRect().width, dir = getComputedStyle(th).direction === "rtl" ? -1 : 1; // RTL: the grip is on the left, so dragging left widens
      const move = (ev) => set((w0 + dir * (ev.clientX - x0)) / remPx());
      const up = () => {
        delete grip.dataset.drag;
        grip.removeEventListener("pointermove", move);
        grip.removeEventListener("pointerup", up);
        grip.removeEventListener("pointercancel", up);
        grip.removeEventListener("lostpointercapture", up);
      };
      grip.addEventListener("pointermove", move);
      grip.addEventListener("pointerup", up);
      grip.addEventListener("pointercancel", up);
      grip.addEventListener("lostpointercapture", up);
    });
    grip.addEventListener("keydown", (e) => {
      const dir = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
      if (!dir) return;
      e.preventDefault();
      const rtl = getComputedStyle(th).direction === "rtl" ? -1 : 1; // RTL: the arrow toward the grip widens, as in a drag
      set(th.getBoundingClientRect().width / remPx() + rtl * dir * STEP);
    });
    grip.addEventListener("click", (e) => e.stopPropagation());
    th.append(grip);
  });
}
