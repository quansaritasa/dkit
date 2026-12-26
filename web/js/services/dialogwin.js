// dialogwin.js — makes a dialog movable (drag its head, not its buttons) and, with resize, resizable (drag the corner grip).
// windowize(d, head, { resize }) -> head; d gets `k-dialog-win` (+ `k-dialog-resize`), head gets `k-dialog-handle`.
// Works on kit.dialog and on a page's own markup: a <dialog>, or a box centred in an overlay. Its offset is its inline `translate`.
// Not a custom property: an inherited one restyles the whole body on every move, so a big body drags with lag.
// The offset and size live only in the inline style, so clearing style.translate / width / height puts the box back.
const KEEP = 40; // px of the box that stays on screen
const MAXED = "k-dialog-max";
// track(node, e, move): pointer capture on node; move(event) runs until the pointer is released.
const track = (node, e, move) => {
  node.setPointerCapture(e.pointerId);
  const end = () => { node.onpointermove = node.onpointerup = node.onpointercancel = node.onlostpointercapture = null; };
  node.onpointermove = move;
  node.onpointerup = node.onpointercancel = node.onlostpointercapture = end;
};
// offset(d) -> [x, y]: the inline translate, read fresh so a page may clear or set it between drags.
const offset = (d) => { const [x = 0, y = 0] = (d.style.translate || "").split(" ").map(parseFloat); return [x || 0, y || 0]; };
const at = (d, x, y) => { d.style.translate = x + "px " + y + "px"; };

export function windowize(d, head, { resize = false } = {}) {
  d.classList.add("k-dialog-win");
  head.classList.add("k-dialog-handle");
  head.onpointerdown = (e) => {
    if (d.classList.contains(MAXED) || e.button || (e.target instanceof Element && e.target.closest("button, input, select, textarea, a"))) return;
    const r = d.getBoundingClientRect(), [x, y] = offset(d);
    const minX = KEEP - r.right + x, maxX = innerWidth - KEEP - r.left + x;
    const minY = -r.top + y, maxY = innerHeight - KEEP - r.top + y;
    const sx = e.clientX - x, sy = e.clientY - y;
    track(head, e, (m) => at(d, Math.max(minX, Math.min(maxX, m.clientX - sx)), Math.max(minY, Math.min(maxY, m.clientY - sy))));
  };
  if (resize) addGrip(d);
  return head;
}

// The grip sizes the box from its bottom-right corner. A centred box grows on both sides,
// so after each size change the translate takes up the drift and the top-left corner stays put.
function addGrip(d) {
  d.classList.add("k-dialog-resize");
  const grip = document.createElement("div");
  grip.className = "k-dialog-grip";
  grip.setAttribute("aria-hidden", "true");
  d.append(grip);
  grip.onpointerdown = (e) => {
    if (d.classList.contains(MAXED) || e.button) return;
    e.preventDefault();
    const r0 = d.getBoundingClientRect(), cs = getComputedStyle(d);
    const minW = parseFloat(cs.minWidth) || 0, minH = parseFloat(cs.minHeight) || 0;
    track(grip, e, (m) => {
      d.style.width = Math.max(minW, Math.min(innerWidth - r0.left, r0.width + m.clientX - e.clientX)) + "px";
      d.style.height = Math.max(minH, Math.min(innerHeight - r0.top, r0.height + m.clientY - e.clientY)) + "px";
      const r = d.getBoundingClientRect(), [x, y] = offset(d);
      at(d, x + r0.left - r.left, y + r0.top - r.top);
    });
  };
}
