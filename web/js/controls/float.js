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

// closeOn: closes a floating node on outside pointerdown, Escape (topmost only), resize, and outer scroll. Returns the cleanup fn.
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
    if (!inside(t)) close(null, false);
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
