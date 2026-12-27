// tabbar/drag.js — drag a tab with the pointer to reorder it, or drop it on another bar of the same group.
// The tab stays ghosted where it was; a dashed slot shows where it will land and a floating copy follows the pointer.
// The bar is not changed on drop: the landing bar's onMove gets { id, bar, from, index, order } and the app repaints.
// Pointer events, not HTML drag and drop: a webview host may claim native drops for files.
import { el } from "../../base/dom.js";

const groups = new Map(); // group name -> Set of handles
const THRESHOLD = 4; // px of travel before a press becomes a drag
let solo = 0;

export function bindDrag(h, group) {
  const g = group || "k-tabbar-" + ++solo;
  if (!groups.has(g)) groups.set(g, new Set());
  groups.get(g).add(h);
  h._group = g;
  h._down = (e) => press(h, e);
  h.el.addEventListener("pointerdown", h._down);
}

export function unbindDrag(h) {
  h.el.removeEventListener("pointerdown", h._down);
  const set = groups.get(h._group);
  if (set) { set.delete(h); if (!set.size) groups.delete(h._group); }
}

function press(h, e) {
  const tab = e.target.closest(".k-tabbar-tab");
  if (e.button !== 0 || !tab || tab.parentElement !== h.el || e.target.closest(".k-tabbar-x, input, textarea, select, [contenteditable]")) return;
  const x0 = e.clientX, y0 = e.clientY;
  let d = null;
  const move = (ev) => {
    if (!d) {
      if (Math.hypot(ev.clientX - x0, ev.clientY - y0) < THRESHOLD) return;
      d = start(h, tab, ev);
    }
    follow(d, ev);
  };
  const end = (ev, cancel) => {
    removeEventListener("pointermove", move);
    removeEventListener("pointerup", up);
    removeEventListener("pointercancel", off);
    removeEventListener("keydown", esc, true);
    if (d) finish(d, cancel);
  };
  const up = (ev) => end(ev, false);
  const off = (ev) => end(ev, true);
  const esc = (ev) => { if (ev.key === "Escape") { ev.preventDefault(); ev.stopPropagation(); end(ev, true); } };
  addEventListener("pointermove", move);
  addEventListener("pointerup", up);
  addEventListener("pointercancel", off);
  addEventListener("keydown", esc, true);
}

function start(h, tab, ev) {
  const r = tab.getBoundingClientRect();
  const ghost = tab.cloneNode(true);
  ghost.className = "k-tabbar-ghost";
  for (const a of ["data-tip", "role", "tabindex", "aria-selected", "aria-label"]) ghost.removeAttribute(a);
  ghost.setAttribute("aria-hidden", "true");
  Object.assign(ghost.style, { width: r.width + "px", height: r.height + "px" });
  document.body.append(ghost);
  const slot = el("div", { className: "k-tabbar-slot", attrs: { "aria-hidden": "true" } });
  tab.setAttribute("data-dragging", "");
  document.documentElement.setAttribute("data-k-tabdrag", "");
  const bars = [...groups.get(h._group)];
  for (const b of bars) b.el.setAttribute("data-drop-ready", "");
  return { h, tab, ghost, slot, bars, bar: null, dx: ev.clientX - r.left, dy: ev.clientY - r.top, w: r.width, hgt: r.height };
}

function follow(d, ev) {
  d.ghost.style.transform = `translate(${ev.clientX - d.dx}px, ${ev.clientY - d.dy}px)`;
  const under = document.elementFromPoint(ev.clientX, ev.clientY);
  const bar = d.bars.find((b) => under && b.el.contains(under)) || d.bar;
  if (!bar) return;
  if (bar !== d.bar) {
    for (const b of d.bars) b.el.toggleAttribute("data-drop", b === bar);
    d.bar = bar;
  }
  // A strip slot is as wide as the tab; a rail slot takes the rail's width and the tab's height.
  d.slot.style.width = bar.vertical ? "" : d.w + "px";
  d.slot.style.height = bar.vertical ? d.hgt + "px" : "";
  const others = [...bar.el.querySelectorAll(":scope > .k-tabbar-tab:not([data-dragging])")];
  // Midpoints are read as if the slot were not there: a slot ahead of a tab pushes it along, and
  // measuring the pushed tab would flip the slot back and forth on every move.
  const s = d.slot.parentElement === bar.el ? d.slot.getBoundingClientRect() : null;
  const shift = (n) => (s && d.slot.compareDocumentPosition(n) & Node.DOCUMENT_POSITION_FOLLOWING ? (bar.vertical ? s.height : s.width) : 0);
  const anchor = others.find((n) => {
    const r = n.getBoundingClientRect();
    return bar.vertical ? ev.clientY < r.top - shift(n) + r.height / 2 : ev.clientX < r.left - shift(n) + r.width / 2;
  }) || null;
  if (d.slot.parentElement !== bar.el || anchor !== d.slot.nextElementSibling) bar.el.insertBefore(d.slot, anchor);
}

function finish(d, cancel) {
  const id = d.tab.dataset.id;
  const target = d.bar;
  let info = null;
  if (!cancel && target && d.slot.parentElement === target.el) {
    const order = [...target.el.children]
      .filter((n) => n === d.slot || (n.classList.contains("k-tabbar-tab") && n !== d.tab))
      .map((n) => (n === d.slot ? id : n.dataset.id));
    const before = target.items().map((x) => String(x.id));
    if (target !== d.h || order.join("\n") !== before.join("\n")) info = { id, bar: target.name, from: d.h.name, index: order.indexOf(id), order };
  }
  d.ghost.remove();
  d.slot.remove();
  d.tab.removeAttribute("data-dragging");
  document.documentElement.removeAttribute("data-k-tabdrag");
  for (const b of d.bars) { b.el.removeAttribute("data-drop-ready"); b.el.removeAttribute("data-drop"); }
  // The release lands on the tab it started on, so the click that follows is part of the drag: swallow it.
  d.h.el.setAttribute("data-dragged", "");
  setTimeout(() => d.h.el.removeAttribute("data-dragged"), 0);
  if (info) target.move(info);
}
