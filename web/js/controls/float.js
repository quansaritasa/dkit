// float.js — placement and outside-dismiss for floating nodes (menu, popover).

export function place(node, anchorRect, align = "start", gap = 6) {
  const vw = innerWidth, vh = innerHeight, r = node.getBoundingClientRect();
  const side = align === "side"; // submenu: beside the anchor row, flipped left when it would overflow
  let x = side ? (anchorRect.right + 2 + r.width > vw - 8 ? anchorRect.left - 2 - r.width : anchorRect.right + 2) : align === "end" ? anchorRect.right - r.width : anchorRect.left;
  let y = side ? anchorRect.top - 8 : anchorRect.bottom + gap;
  if (!side && y + r.height > vh - 8 && anchorRect.top - gap - r.height > 8) y = anchorRect.top - gap - r.height; // flip up
  x = Math.max(8, Math.min(x, vw - r.width - 8));
  y = Math.max(8, Math.min(y, vh - r.height - 8));
  node.style.left = x + "px";
  node.style.top = y + "px";
}

// closeOn: closes a floating node on outside pointerdown, Escape, resize, and outer scroll. Returns the cleanup fn.
export function closeOn(node, anchor, close) {
  const down = (e) => { if (!node.contains(e.target) && !e.target.closest("[data-k-sub]") && !(anchor && anchor.contains && anchor.contains(e.target))) close(null, false); };
  const key = (e) => { if (e.key === "Escape") { e.preventDefault(); close(null, true); } };
  const away = (e) => { if (!node.contains(e.target) && !e.target.closest("[data-k-sub]")) close(null, false); };
  const tid = setTimeout(() => document.addEventListener("pointerdown", down, true));
  document.addEventListener("keydown", key, true);
  addEventListener("resize", away);
  document.addEventListener("scroll", away, true);
  return () => {
    clearTimeout(tid);
    document.removeEventListener("pointerdown", down, true);
    document.removeEventListener("keydown", key, true);
    removeEventListener("resize", away);
    document.removeEventListener("scroll", away, true);
  };
}
