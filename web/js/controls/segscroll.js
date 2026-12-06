// Segmented control overflow: drag to scroll, and centre the clicked item so hidden neighbours show.
const THRESHOLD = 4;

export function centerItem(item) {
  const g = item.closest(".k-seg");
  if (!g || g.scrollWidth <= g.clientWidth) return;
  const left = item.offsetLeft - (g.clientWidth - item.offsetWidth) / 2;
  g.scrollTo({ left, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
}

// Flags hidden items on each side; CSS fades that edge.
function mark(g) {
  const max = g.scrollWidth - g.clientWidth;
  g.toggleAttribute("data-more-l", g.scrollLeft > 1);
  g.toggleAttribute("data-more-r", g.scrollLeft < max - 1);
}

export function installSegDrag(root = document) {
  const ro = new ResizeObserver((es) => es.forEach((e) => mark(e.target)));
  const watch = (n) => n.querySelectorAll?.(".k-seg").forEach((g) => { ro.observe(g); mark(g); });
  watch(root);
  new MutationObserver((ms) => ms.forEach((m) => {
    m.addedNodes.forEach((n) => { if (n.nodeType === 1) { if (n.matches(".k-seg")) { ro.observe(n); mark(n); } watch(n); } });
    if (m.target.closest?.(".k-seg")) mark(m.target.closest(".k-seg"));
  })).observe(root === document ? document.documentElement : root, { childList: true, subtree: true });
  root.addEventListener("scroll", (e) => e.target.classList?.contains("k-seg") && mark(e.target), { capture: true, passive: true });
  root.addEventListener("pointerdown", (e) => {
    const g = e.target.closest(".k-seg");
    if (!g || e.button !== 0 || g.scrollWidth <= g.clientWidth) return;
    const x0 = e.clientX, s0 = g.scrollLeft;
    let drag = false;
    const move = (m) => {
      if (!drag && Math.abs(m.clientX - x0) < THRESHOLD) return;
      drag = true;
      g.scrollLeft = s0 - (m.clientX - x0);
    };
    const up = () => {
      removeEventListener("pointermove", move);
      removeEventListener("pointerup", up);
      removeEventListener("pointercancel", up);
      if (drag) addEventListener("click", (c) => c.stopPropagation(), { capture: true, once: true });
    };
    addEventListener("pointermove", move);
    addEventListener("pointerup", up);
    addEventListener("pointercancel", up);
  });
}
