// dialogwin.js — makes a dialog() movable: drag its kit.win-style head (not its buttons).
// windowize(d, head) -> head; d gets `k-dialog-win`, its offset is its inline `translate`.
// Not a custom property: an inherited one restyles the whole body on every move, so a big body drags with lag.
export function windowize(d, head) {
  d.classList.add("k-dialog-win");
  let x = 0, y = 0;
  head.onpointerdown = (e) => {
    if (d.classList.contains("k-dialog-max") || e.button || (e.target instanceof Element && e.target.closest("button"))) return;
    const r = d.getBoundingClientRect();
    const minX = 40 - r.right + x, maxX = innerWidth - 40 - r.left + x;
    const minY = -r.top + y, maxY = innerHeight - 40 - r.top + y;
    const sx = e.clientX - x, sy = e.clientY - y;
    head.setPointerCapture(e.pointerId);
    const end = () => { head.onpointermove = head.onpointerup = head.onpointercancel = head.onlostpointercapture = null; };
    head.onpointermove = (m) => {
      x = Math.max(minX, Math.min(maxX, m.clientX - sx));
      y = Math.max(minY, Math.min(maxY, m.clientY - sy));
      d.style.translate = x + "px " + y + "px";
    };
    head.onpointerup = head.onpointercancel = head.onlostpointercapture = end;
  };
  return head;
}
