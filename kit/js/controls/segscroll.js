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
  const ac = new AbortController();
  const ro = new ResizeObserver((es) => es.forEach((e) => mark(e.target)));
  const watch = (n) => n.querySelectorAll?.(".k-seg").forEach((g) => { ro.observe(g); mark(g); });
  const unwatch = (n) => {
    if (n.nodeType !== 1) return;
    if (n.matches(".k-seg")) ro.unobserve(n);
    n.querySelectorAll?.(".k-seg").forEach((g) => ro.unobserve(g));
  };
  watch(root);
  const mo = new MutationObserver((ms) => ms.forEach((m) => {
    m.addedNodes.forEach((n) => { if (n.nodeType === 1) { if (n.matches(".k-seg")) { ro.observe(n); mark(n); } watch(n); } });
    m.removedNodes.forEach(unwatch);
    if (m.target instanceof Element && m.target.closest(".k-seg")) mark(m.target.closest(".k-seg"));
  }));
  const target = root === document ? document.documentElement : root;
  if (target) mo.observe(target, { childList: true, subtree: true });
  root.addEventListener("scroll", (e) => e.target instanceof Element && e.target.classList.contains("k-seg") && mark(e.target), { capture: true, passive: true, signal: ac.signal });
  root.addEventListener("pointerdown", (e) => {
    const g = e.target instanceof Element ? e.target.closest(".k-seg") : null;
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
      if (drag) {
        const eat = (c) => c.stopPropagation();
        addEventListener("click", eat, { capture: true, once: true });
        setTimeout(() => removeEventListener("click", eat, true), 0);
      }
    };
    addEventListener("pointermove", move);
    addEventListener("pointerup", up);
    addEventListener("pointercancel", up);
  }, { signal: ac.signal });
  return () => { ac.abort(); mo.disconnect(); ro.disconnect(); };
}
