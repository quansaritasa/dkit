// float.js — placement and outside-dismiss for floating nodes (menu, popover).

export function place(node, anchorRect, align = "start", gap = 6) {
  const vw = innerWidth, vh = innerHeight, r = { width: node.offsetWidth, height: node.offsetHeight }; // layout size: the open animation's scale would shrink a measured rect and misalign the edges
  const side = align === "side"; // submenu: beside the anchor row, flipped left when it would overflow
  // start / end are logical: in RTL, start lines up the right edges. Either one flips to the other edge when it
  // would run off the viewport and the other fits, so a menu from a button in a corner hangs inward, still edge-aligned.
  const rightEdge = (align === "end") !== (getComputedStyle(node).direction === "rtl");
  const fromLeft = anchorRect.left, fromRight = anchorRect.right - r.width;
  let x = side ? (anchorRect.right + 2 + r.width > vw - 8 ? anchorRect.left - 2 - r.width : anchorRect.right + 2) : rightEdge ? fromRight : fromLeft;
  if (!side && !rightEdge && x + r.width > vw - 8 && fromRight >= 8) x = fromRight;
  if (!side && rightEdge && x < 8 && fromLeft + r.width <= vw - 8) x = fromLeft;
  let y = side ? anchorRect.top - 8 : anchorRect.bottom + gap;
  if (!side && y + r.height > vh - 8 && anchorRect.top - gap - r.height > 8) y = anchorRect.top - gap - r.height; // flip up
  x = Math.max(8, Math.min(x, vw - r.width - 8));
  y = Math.max(8, Math.min(y, vh - r.height - 8));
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
  node._release = () => anchor.style.removeProperty("anchor-name");
  return true;
}
export const release = (node) => node._release && node._release();

// closeOn: closes a floating node on outside pointerdown, Escape (topmost only), resize, and outer scroll (not when anchored: it follows its anchor). Returns the cleanup fn.
const escStack = [];
const owners = new WeakMap();
const isOwnedBy = (t, node) => {
  for (let cur = t && t.closest(".k-menu, .k-popover"); cur; cur = owners.get(cur)) if (cur === node) return true;
  return false;
};
export function closeOn(node, anchor, close) {
  const owner = anchor && anchor.closest ? anchor.closest(".k-menu, .k-popover") : null;
  if (owner && owner !== node) owners.set(node, owner);
  const inside = (t) => !!(t && (node.contains(t) || isOwnedBy(t, node)));
  const down = (e) => {
    const t = e.target instanceof Element ? e.target : null;
    if (!inside(t) && !(t && anchor && anchor.contains && anchor.contains(t))) close(null, false);
  };
  const key = (e) => {
    if (e.key === "Escape" && escStack[escStack.length - 1] === close) {
      e.preventDefault();
      e.stopImmediatePropagation();
      close(null, true);
    }
  };
  const away = (e) => {
    const t = e.target instanceof Element ? e.target : null;
    if (inside(t)) return;
    if (node.dataset.anchor) return; // anchored: the browser moves the node with its anchor, so a scroll does not dismiss
    close(null, false);
  };
  const onResize = () => close(null, false);
  escStack.push(close);
  const tid = setTimeout(() => {
    document.addEventListener("pointerdown", down, true);
    document.addEventListener("scroll", away, true);
  });
  document.addEventListener("keydown", key, true);
  addEventListener("resize", onResize);
  return () => {
    owners.delete(node);
    const i = escStack.lastIndexOf(close);
    if (i >= 0) escStack.splice(i, 1);
    clearTimeout(tid);
    document.removeEventListener("pointerdown", down, true);
    document.removeEventListener("keydown", key, true);
    removeEventListener("resize", onResize);
    document.removeEventListener("scroll", away, true);
  };
}

// reveal: scrolls only the floating node itself to show row. scrollIntoView would also scroll the page behind an anchored node.
export function reveal(node, row) {
  const r = row.getBoundingClientRect(), c = node.getBoundingClientRect();
  if (r.top < c.top) node.scrollTop -= c.top - r.top;
  else if (r.bottom > c.bottom) node.scrollTop += r.bottom - c.bottom;
}
