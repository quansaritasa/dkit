// grip.js — the draggable, focusable divider between two siblings of a tiles node. Handlers bind once on the root.
// A grip holds data-node (path of its node, "" = top) and data-i (the child before it). Resizing edits the live tree's sizes, then updates
// --k-tiles-size on the node's children in place (no re-render), so pane content is not touched.
import { el } from "../../base/dom.js";
import { t } from "../../base/text.js";

export const gripEl = (dir, node, i) => el("div", {
  className: "k-tiles-grip",
  attrs: { role: "separator", tabindex: "0", "aria-label": t("resizePane"), "aria-orientation": dir === "row" ? "vertical" : "horizontal", "data-node": node, "data-i": i },
});

const remPx = () => parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
const nodeAt = (tree, path) => (path ? path.split(".").map(Number) : []).reduce((n, i) => n.children[i], tree);
const rtl = (root) => getComputedStyle(root).direction === "rtl";

// Where a grip's pair can sit: fractions of its node. lo/hi keep both neighbours at least minSize rem wide.
function limits(box, n, i, min) {
  const r = box.getBoundingClientRect(), extent = (n.dir === "row" ? r.width : r.height) || 1;
  const total = n.sizes[i] + n.sizes[i + 1], lo = Math.min(min * remPx() / extent, total / 2);
  return { extent, total, lo, hi: total - lo };
}

const kids = (box) => [...box.children].filter((c) => !c.classList.contains("k-tiles-grip"));

function apply(box, n) { kids(box).forEach((c, k) => c.style.setProperty("--k-tiles-size", n.sizes[k])); }

// aria-valuenow / min / max on every grip: the integer percent of the node the preceding pane takes.
export function syncGrips(root, s) {
  for (const g of root.querySelectorAll(".k-tiles-grip")) {
    const n = nodeAt(s.tree, g.dataset.node), i = +g.dataset.i, box = g.parentElement;
    const { lo, hi } = limits(box, n, i, s.min);
    g.setAttribute("aria-valuenow", Math.round(n.sizes[i] * 100));
    g.setAttribute("aria-valuemin", Math.round(lo * 100));
    g.setAttribute("aria-valuemax", Math.round(hi * 100));
  }
}

// Sets the preceding pane's fraction (clamped), shifting the gap to the next sibling. True when it moved.
function setBefore(root, s, g, value) {
  const n = nodeAt(s.tree, g.dataset.node), i = +g.dataset.i, { lo, hi, total } = limits(g.parentElement, n, i, s.min);
  const a = Math.min(hi, Math.max(lo, value));
  if (Math.abs(a - n.sizes[i]) < 1e-9) return false;
  n.sizes[i] = a; n.sizes[i + 1] = total - a;
  apply(g.parentElement, n); syncGrips(root, s);
  return true;
}

export function bindGrips(root, s, changed) {
  let drag = null;
  const grip = (e) => e.target instanceof Element ? e.target.closest(".k-tiles-grip") : null;
  const down = (e) => {
    const g = grip(e);
    if (!g || e.button > 0) return;
    const n = nodeAt(s.tree, g.dataset.node), i = +g.dataset.i, row = n.dir === "row";
    drag = { g, row, from: row ? e.clientX : e.clientY, a: n.sizes[i], moved: false, flip: row && rtl(root) ? -1 : 1 };
    g.setPointerCapture?.(e.pointerId); g.dataset.active = ""; root.dataset.resizing = "";
    e.preventDefault();
  };
  const move = (e) => {
    if (!drag) return;
    const n = nodeAt(s.tree, drag.g.dataset.node), { extent } = limits(drag.g.parentElement, n, +drag.g.dataset.i, s.min);
    const d = ((drag.row ? e.clientX : e.clientY) - drag.from) * drag.flip / extent;
    if (setBefore(root, s, drag.g, drag.a + d)) drag.moved = true;
  };
  const up = () => {
    if (!drag) return;
    const { g, moved } = drag; drag = null;
    delete g.dataset.active; delete root.dataset.resizing;
    if (moved) changed();
  };
  const key = (e) => {
    const g = grip(e);
    if (!g || e.altKey || e.ctrlKey || e.metaKey) return;
    const n = nodeAt(s.tree, g.dataset.node), i = +g.dataset.i, row = n.dir === "row";
    const { extent, lo, hi } = limits(g.parentElement, n, i, s.min), step = remPx() / extent;
    const sign = { ArrowRight: row ? 1 : 0, ArrowLeft: row ? -1 : 0, ArrowDown: row ? 0 : 1, ArrowUp: row ? 0 : -1 }[e.key];
    let v;
    if (e.key === "Home") v = lo; else if (e.key === "End") v = hi;
    else if (sign) v = n.sizes[i] + sign * (row && rtl(root) ? -1 : 1) * step;
    else return;
    e.preventDefault();
    if (setBefore(root, s, g, v)) changed();
  };
  root.addEventListener("pointerdown", down); root.addEventListener("pointermove", move);
  root.addEventListener("pointerup", up); root.addEventListener("pointercancel", up); root.addEventListener("keydown", key);
  return () => {
    root.removeEventListener("pointerdown", down); root.removeEventListener("pointermove", move);
    root.removeEventListener("pointerup", up); root.removeEventListener("pointercancel", up); root.removeEventListener("keydown", key);
  };
}
