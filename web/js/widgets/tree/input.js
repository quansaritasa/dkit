// tree/input.js — clicks and keys on kit.tree. S is the tree's shared state (index.js).
// With opts.multi: Mod+click adds or drops one row, Shift+click picks the range from the last plain or Mod click,
// Shift+arrows and Shift+Home/End grow the range from the keyboard, Mod+A picks every shown row, Mod+Space flips the active row.
import { isBranch } from "./row.js";

const mod = (e) => e.metaKey || e.ctrlKey;

export function bindInput(S) {
  const { root, sizer, opts } = S;
  const rowOf = (t) => { const row = t && t.closest(".k-tree-item"); return row ? S.flat[+row.dataset.i] : null; };

  // Pick the rows between the range start and m, in the order they are shown.
  function range(m) {
    const from = S.meta.get(S.pickFrom ?? S.sel) || m;
    const [a, b] = from.i <= m.i ? [from.i, m.i] : [m.i, from.i];
    S.picked = new Set(S.flat.slice(a, b + 1).map((x) => x.n.id));
    S.act = m.n.id;
    S.render(true);
    S.emitPick();
  }
  function flip(m) {
    S.picked.has(m.n.id) ? S.picked.delete(m.n.id) : S.picked.add(m.n.id);
    S.act = m.n.id; S.pickFrom = m.n.id;
    S.render(true);
    S.emitPick();
  }

  sizer.addEventListener("click", (e) => {
    const t = e.target instanceof Element ? e.target : null;
    if (!t || t.closest(".k-tree-actions") || root.hasAttribute("data-dragged")) return;
    const m = rowOf(t);
    if (!m) return;
    if (t.closest(".k-caret")) { S.act = m.n.id; S.toggle(m); return; }
    if (opts.multi && e.shiftKey) range(m);
    else if (opts.multi && mod(e)) flip(m);
    else S.activate(m);
  });
  sizer.addEventListener("dblclick", (e) => {
    const t = e.target instanceof Element ? e.target : null;
    const m = rowOf(t);
    if (m && opts.toggleOnClick === false && !t.closest(".k-caret, .k-tree-actions")) S.toggle(m);
  });
  root.addEventListener("keydown", (e) => {
    const m = S.meta.get(S.act), g = S.g;
    if (!m || !g.rowH || e.target !== root) return;
    const page = Math.max(1, Math.floor(root.clientHeight / g.rowH) - 1), expanded = isBranch(m.n) && S.isOpen(m);
    const to = { ArrowDown: m.i + 1, ArrowUp: m.i - 1, Home: 0, End: S.flat.length - 1, PageDown: m.i + page, PageUp: m.i - page }[e.key];
    if (opts.multi && mod(e) && e.key.toLowerCase() === "a") {
      S.picked = new Set(S.flat.map((x) => x.n.id));
      S.render(true);
      S.emitPick();
    } else if (opts.multi && mod(e) && e.key === " ") flip(m);
    else if (to != null) {
      const next = S.flat[Math.max(0, Math.min(to, S.flat.length - 1))];
      if (opts.multi && e.shiftKey) { if (S.pickFrom == null) S.pickFrom = m.n.id; S.go(next); range(next); } else S.go(next);
    } else if (e.key === "ArrowRight" && isBranch(m.n) && !expanded) S.toggle(m);
    else if (e.key === "ArrowRight" && expanded && S.flat[m.i + 1]?.parent === m) S.go(S.flat[m.i + 1]);
    else if (e.key === "ArrowLeft" && expanded) S.toggle(m);
    else if (e.key === "ArrowLeft" && m.parent) S.go(m.parent);
    else if (e.key === "Enter" || e.key === " ") S.activate(m);
    else return;
    e.preventDefault();
  });
}
