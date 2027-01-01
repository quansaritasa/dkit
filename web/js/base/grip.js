// grip.js — the separator of a foldable side pane (sidebar.js, split.js). grip(o) binds the handlers once on the document.
// Drag sets o.prop on the root (clamped to o.bounds); dragging below 70% of min folds (o.live: while dragging, and dragging back unfolds;
// else on release). Double-click / Enter / Space fold or unfold; ←/→ nudge 1rem toward the content side, mirrored for an end pane and
// for RTL; Home / End jump to min / max; a grow key on a folded pane unfolds it. aria-valuenow / -min (0) / -max follow the width.
// data-k-<o.name>-key="x" keeps width and fold in localStorage ("kit-<o.name>:x"), restored on load or by restore(root).
// o: { name, root, sel, prop, live?, isEnd(root), edge(root, right) -> px of the pane's fixed edge, width(root) -> open rem,
//      bounds(root) -> { min, max } rem, fold(root, collapsed?) the widget's own toggle, sync(root) after a drag step, done(root) after a change }
const NUDGE = 1; // rem
const remPx = () => parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;

export function grip(o) {
  const own = (root) => [...root.children].find((c) => c.matches(o.sel));
  const rootOf = (t) => { const g = t instanceof Element ? t.closest(o.sel) : null; return g && g.parentElement?.matches(o.root) ? g.parentElement : null; };
  // true when the content is to the right of the pane, so moving right widens it
  const right = (root) => (getComputedStyle(root).direction === "rtl") === o.isEnd(root);
  const folded = (root) => root.hasAttribute("data-collapsed");
  const keyOf = (root) => root.getAttribute(`data-k-${o.name}-key`);
  const set = (root, rem) => { const { min, max } = o.bounds(root); root.style.setProperty(o.prop, +Math.min(max, Math.max(min, rem)).toFixed(3) + "rem"); };
  const api = {
    set,
    aria(root) {
      const g = own(root);
      if (!g) return;
      const { min, max } = o.bounds(root);
      g.setAttribute("aria-valuemin", "0");
      g.setAttribute("aria-valuemax", String(Math.round(max)));
      g.setAttribute("aria-valuenow", String(folded(root) ? 0 : Math.round(Math.max(min, o.width(root)))));
    },
    save(root) {
      const key = keyOf(root);
      if (key) try { localStorage.setItem(`kit-${o.name}:${key}`, JSON.stringify({ w: root.style.getPropertyValue(o.prop), c: folded(root) })); } catch {}
    },
    // Puts back the saved width and fold; true when something was saved.
    restore(root) {
      const key = keyOf(root);
      let saved = null;
      if (key) try { saved = JSON.parse(localStorage.getItem(`kit-${o.name}:${key}`)); } catch {}
      if (saved?.w) root.style.setProperty(o.prop, saved.w);
      if (saved) root.toggleAttribute("data-collapsed", !!saved.c);
      return !!saved;
    },
  };
  if (typeof document === "undefined") return api;

  document.addEventListener("pointerdown", (e) => {
    const root = rootOf(e.target);
    if (!root || e.button) return;
    e.preventDefault();
    const g = own(root), r = remPx(), dir = right(root), edge = o.edge(root, dir), { min } = o.bounds(root);
    let raw = 0, moved = false;
    g.setPointerCapture(e.pointerId);
    root.toggleAttribute("data-resizing", true);
    const end = (up) => {
      g.onpointermove = g.onpointerup = g.onpointercancel = g.onlostpointercapture = null;
      root.removeAttribute("data-resizing");
      if (!moved) return;
      if (up && !o.live && raw < min * 0.7) o.fold(root, true); else o.done(root);
    };
    g.onpointermove = (m) => {
      moved = true;
      raw = (dir ? m.clientX - edge : edge - m.clientX) / r;
      const fold = raw < min * 0.7;
      if (o.live) root.toggleAttribute("data-collapsed", fold);
      if (!(o.live && fold)) set(root, raw);
      o.sync(root);
    };
    g.onpointerup = () => end(true);
    g.onpointercancel = g.onlostpointercapture = () => end(false);
  });

  document.addEventListener("dblclick", (e) => { const root = rootOf(e.target); if (root) o.fold(root); });
  document.addEventListener("focusin", (e) => { const root = rootOf(e.target); if (root) o.sync(root); });

  document.addEventListener("keydown", (e) => {
    const root = rootOf(e.target);
    if (!root) return;
    if (e.key === "Enter" || e.key === " ") { e.preventDefault(); o.fold(root); return; }
    const { min, max } = o.bounds(root);
    const step = { ArrowLeft: -NUDGE, ArrowRight: NUDGE }[e.key] * (right(root) ? 1 : -1);
    let w;
    if (step) w = o.width(root) + step;
    else if (e.key === "Home") w = min;
    else if (e.key === "End") w = max;
    else return;
    e.preventDefault();
    if (folded(root)) {
      if (step < 0) return; // already folded: shrinking does nothing
      root.removeAttribute("data-collapsed");
      if (step) w = min;
    }
    set(root, w);
    o.done(root);
  });
  return api;
}
