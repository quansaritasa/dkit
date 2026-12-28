// tree/drag.js — drag rows of kit.tree onto a branch, or onto the empty space below the rows (target null).
// Pointer events, as in kit.tabbar: a webview host may claim native drops for files. A picked row carries every picked row.
// While dragging, S.drag = { ids, drop } marks the rows (data-dragging, data-drop), a copy of the label follows the pointer,
// the tree scrolls near its top and bottom edge, and a closed branch held under the pointer opens. Esc cancels.
import { el } from "../../base/dom.js";
import { isBranch } from "./row.js";

const THRESHOLD = 4, EDGE = 24, HOLD = 700;

export function bindDrag(S) {
  const { root, sizer, opts } = S;
  // not onto a dragged row, nor into one of the dragged branches
  const inside = (m, ids) => { for (let p = m; p; p = p.parent) if (ids.has(p.n.id)) return true; return false; };
  const allowed = (ids, m) => {
    if (m && (!isBranch(m.n) || inside(m, ids))) return false;
    return opts.drag.canDrop ? opts.drag.canDrop([...ids], m ? m.n : null) !== false : true;
  };

  function down(e) {
    const t = e.target instanceof Element ? e.target : null;
    const row = t && t.closest(".k-tree-item");
    if (e.button !== 0 || !row || t.closest(".k-caret, .k-tree-actions, input, textarea, select, [contenteditable]")) return;
    const m = S.flat[+row.dataset.i];
    if (m.n.header) return;
    const x0 = e.clientX, y0 = e.clientY;
    let d = null;
    const move = (ev) => {
      if (!d) {
        if (Math.hypot(ev.clientX - x0, ev.clientY - y0) < THRESHOLD) return;
        d = start(m, row);
      }
      d.x = ev.clientX; d.y = ev.clientY;
      over(d);
    };
    const end = (cancel) => {
      removeEventListener("pointermove", move);
      removeEventListener("pointerup", up);
      removeEventListener("pointercancel", off);
      removeEventListener("keydown", esc, true);
      if (d) finish(d, cancel);
    };
    const up = () => end(false), off = () => end(true);
    const esc = (ev) => { if (ev.key === "Escape") { ev.preventDefault(); ev.stopPropagation(); end(true); } };
    addEventListener("pointermove", move);
    addEventListener("pointerup", up);
    addEventListener("pointercancel", off);
    addEventListener("keydown", esc, true);
  }

  function start(m, row) {
    const ids = new Set(opts.multi && S.picked.has(m.n.id) ? S.picked : [m.n.id]);
    const label = ids.size > 1 ? `${m.n.label} +${ids.size - 1}` : m.n.label;
    const ghost = el("div", { className: "k-tree-ghost", textContent: label, attrs: { "aria-hidden": "true" } });
    document.body.append(ghost);
    S.drag = { ids, drop: undefined };
    root.setAttribute("data-dragging", "");
    S.render(true);
    const d = { ids, ghost, target: undefined, x: 0, y: 0, timer: 0, raf: 0 };
    const tick = () => { // scroll while the pointer rests near an edge
      const r = root.getBoundingClientRect();
      const v = d.y < r.top + EDGE ? -1 : d.y > r.bottom - EDGE ? 1 : 0;
      if (v && d.x >= r.left && d.x <= r.right) { root.scrollTop += v * 8; over(d); }
      d.raf = requestAnimationFrame(tick);
    };
    d.raf = requestAnimationFrame(tick);
    return d;
  }

  function over(d) {
    d.ghost.style.transform = `translate(${d.x + 12}px, ${d.y + 8}px)`;
    const under = document.elementFromPoint(d.x, d.y);
    const row = under && root.contains(under) ? under.closest(".k-tree-item, .k-tree-head") : null; // a header takes no drop
    const m = row ? S.flat[+row.dataset.i] : null;
    // a leaf row drops into nothing; space below the rows drops at the top level
    const target = row ? (allowed(d.ids, m) ? m : undefined) : under && root.contains(under) && allowed(d.ids, null) ? null : undefined;
    const id = target === undefined ? undefined : target ? target.n.id : null;
    if (id === S.drag.drop) return;
    S.drag.drop = id;
    d.target = target;
    root.toggleAttribute("data-drop-root", id === null);
    S.render(true);
    clearTimeout(d.timer);
    if (target && !S.isOpen(target)) d.timer = setTimeout(() => S.setOpen(target, true), HOLD);
  }

  function finish(d, cancel) {
    cancelAnimationFrame(d.raf);
    clearTimeout(d.timer);
    d.ghost.remove();
    S.drag = null;
    root.removeAttribute("data-dragging");
    root.removeAttribute("data-drop-root");
    // the release lands on the row it started on, so the click that follows is part of the drag
    root.setAttribute("data-dragged", "");
    setTimeout(() => root.removeAttribute("data-dragged"), 0);
    S.render(true);
    if (!cancel && d.target !== undefined && opts.drag.onDrop) opts.drag.onDrop([...d.ids], d.target ? d.target.n : null);
  }

  sizer.addEventListener("pointerdown", down);
  return () => sizer.removeEventListener("pointerdown", down);
}
