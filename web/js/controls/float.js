// float.js — placement and dismiss wiring for floating nodes (menu, popover).
import { clamp } from "../base/dom.js";

export const EDGE = 8; // the gap kept between a floating node and the viewport edge
const SIDE_GAP = 2; // between a submenu and its parent menu

export function place(node, anchorRect, align = "start", gap = 6) {
  const vw = innerWidth, vh = innerHeight, r = { width: node.offsetWidth, height: node.offsetHeight }; // layout size: the open animation's scale would shrink a measured rect and misalign the edges
  const side = align === "side"; // submenu: beside the anchor row, flipped left when it would overflow
  // start / end are logical: in RTL, start lines up the right edges. Either one flips to the other edge when it
  // would run off the viewport and the other fits, so a menu from a button in a corner hangs inward, still edge-aligned.
  const rightEdge = (align === "end") !== (getComputedStyle(node).direction === "rtl");
  const fromLeft = anchorRect.left, fromRight = anchorRect.right - r.width;
  let x = side ? (anchorRect.right + SIDE_GAP + r.width > vw - EDGE ? anchorRect.left - SIDE_GAP - r.width : anchorRect.right + SIDE_GAP) : rightEdge ? fromRight : fromLeft;
  if (!side && !rightEdge && x + r.width > vw - EDGE && fromRight >= EDGE) x = fromRight;
  if (!side && rightEdge && x < EDGE && fromLeft + r.width <= vw - EDGE) x = fromLeft;
  let y = side ? anchorRect.top - 8 : anchorRect.bottom + gap; // side: up by the menu's top padding, so the first row sits level with the anchor row
  if (!side && y + r.height > vh - EDGE && anchorRect.top - gap - r.height > EDGE) y = anchorRect.top - gap - r.height; // flip up
  x = clamp(x, EDGE, vw - r.width - EDGE);
  y = clamp(y, EDGE, vh - r.height - EDGE);
  node.style.left = x + "px";
  node.style.top = y + "px";
}

// anchorTo: where CSS anchor positioning exists, lets the browser place node against anchor (overlay.css, data-anchor); returns false when
// place() must do it. The anchor gets a unique name for as long as the node is open; the returned-from-anchorTo cleanup is `release`.
let anchorSeq = 0;
const anchored = () => CSS.supports("position-anchor: --a"); // read per call, so a test can force the fallback
export function anchorTo(node, anchor, align = "start") {
  if (!anchor || !anchor.style || !anchored()) return false;
  const name = "--k-a" + ++anchorSeq;
  anchor.style.setProperty("anchor-name", name);
  node.style.setProperty("position-anchor", name);
  node.dataset.anchor = align;
  node._release = () => { if (anchor.style.getPropertyValue("anchor-name") === name) anchor.style.removeProperty("anchor-name"); };
  return true;
}
export const release = (node) => node._release && node._release();

// closeOn: wires dismissal of a floating node and returns the cleanup fn. Where the popover API exists the node is popover="auto", so
// the browser does outside click and Escape (topmost only, a nested menu or popover living inside its owner's DOM survives); a
// beforetoggle to "closed" is all that is heard. Resize closes, and so does an outer scroll unless anchored (it follows its anchor).
// Without the popover API a pointerdown outside and Escape on the node do the same.
let pressed = null; // the anchor last pressed while its overlay was open: light dismiss closes the overlay, then its click must not reopen it
export const pressedOn = (anchor) => { const hit = !!pressed && pressed.anchor === anchor && Date.now() - pressed.at < 600; if (hit) pressed = null; return hit; };
export function closeOn(node, anchor, close) {
  const native = node.hasAttribute("popover");
  let esc = false;
  const onKey = (e) => { if (e.key === "Escape") { esc = true; setTimeout(() => (esc = false)); } };
  const onToggle = (e) => { if (e.newState === "closed") close(null, esc); };
  const press = () => { pressed = { anchor, at: Date.now() }; };
  const inside = (t) => !!(t && node.contains(t));
  const down = (e) => {
    const t = e.target instanceof Element ? e.target : null;
    if (!inside(t) && !(t && anchor && anchor.contains && anchor.contains(t))) close(null, false);
  };
  const nodeKey = (e) => { if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); close(null, true); } };
  const away = (e) => {
    if (inside(e.target instanceof Element ? e.target : null) || node.dataset.anchor) return;
    close(null, false);
  };
  const onResize = () => close(null, false);
  const tid = setTimeout(() => {
    if (!native) document.addEventListener("pointerdown", down, true);
    document.addEventListener("scroll", away, true);
  });
  if (native) { node.addEventListener("beforetoggle", onToggle); document.addEventListener("keydown", onKey, true); }
  else node.addEventListener("keydown", nodeKey);
  if (anchor && anchor.addEventListener) anchor.addEventListener("pointerdown", press, true);
  addEventListener("resize", onResize);
  // Anchored: the browser follows the anchor, so nothing else notices it being re-rendered away; a gone anchor closes the node.
  // IO only reports a change of intersection, and an anchor already off-screen or clipped that is then removed is no change:
  // while it is out of view, check it every frame instead.
  let poll = 0;
  const watch = () => { poll = anchor.isConnected ? requestAnimationFrame(watch) : (close(null, false), 0); };
  const io = node.dataset.anchor && anchor && typeof IntersectionObserver !== "undefined"
    ? new IntersectionObserver((es) => { cancelAnimationFrame(poll); poll = 0; if (!anchor.isConnected) close(null, false); else if (!es[es.length - 1].isIntersecting) watch(); }) : null;
  if (io) io.observe(anchor);
  return () => {
    clearTimeout(tid);
    if (io) io.disconnect();
    cancelAnimationFrame(poll);
    node.removeEventListener("beforetoggle", onToggle);
    node.removeEventListener("keydown", nodeKey);
    document.removeEventListener("keydown", onKey, true);
    document.removeEventListener("pointerdown", down, true);
    document.removeEventListener("scroll", away, true);
    if (anchor && anchor.removeEventListener) anchor.removeEventListener("pointerdown", press, true);
    removeEventListener("resize", onResize);
  };
}
// host: where an overlay opened from anchor is appended. Inside the owning menu or popover (so native light dismiss keeps the owner open),
// else inside the nearest <dialog> (so it is not inert), else the body.
export const host = (anchor) => (anchor && anchor.closest && anchor.closest(".k-menu, .k-popover, dialog")) || document.body;

// reveal: scrolls only the floating node itself to show row. scrollIntoView would also scroll the page behind an anchored node.
export function reveal(node, row) {
  const r = row.getBoundingClientRect(), c = node.getBoundingClientRect();
  if (r.top < c.top) node.scrollTop -= c.top - r.top;
  else if (r.bottom > c.bottom) node.scrollTop += r.bottom - c.bottom;
}
