// tree/input.js — clicks and keys on kit.tree. S is the tree's shared state (index.js).
// With opts.multi: Mod+click adds or drops one row, Shift+click picks the range from the last plain or Mod click,
// Shift+arrows and Shift+Home/End grow the range from the keyboard, Mod+A picks every shown row, Mod+Space flips the active row.
// Header rows are never picked and the arrows step over them. On tiles, Up/Down keep the column and Left/Right step along.
import { clamp } from "../../base/dom.js";
import { isBranch } from "./row.js";

const mod = (e) => e.metaKey || e.ctrlKey;
const items = (list) => list.filter((x) => !x.n.header).map((x) => x.n.id);

export function bindInput(S) {
  const { root, sizer, opts } = S;
  const rowOf = (t) => { const row = t && t.closest(".k-tree-item"); return row ? S.flat[+row.dataset.i] : null; };
  // the first row from j that is not a header, going d (then back the other way)
  const land = (j, d) => {
    const f = S.flat, ok = (k) => k >= 0 && k < f.length;
    j = clamp(j, 0, f.length - 1);
    for (let k = j; ok(k); k += d) if (!f[k].n.header) return f[k];
    for (let k = j; ok(k); k -= d) if (!f[k].n.header) return f[k];
    return null;
  };

  // Pick the rows between the range start and m, in the order they are shown.
  function range(m) {
    const from = S.meta.get(S.pickFrom ?? S.sel) || m;
    const [a, b] = from.i <= m.i ? [from.i, m.i] : [m.i, from.i];
    S.picked = new Set(items(S.flat.slice(a, b + 1)));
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
    if (!t || t.closest(".k-tree-actions, input, textarea, select, [contenteditable]") || root.hasAttribute("data-dragged")) return; // an inline edit box owns its clicks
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
    const m = S.meta.get(S.act), g = S.g, was = S.act;
    if (!m || !g.rowH || e.target !== root) return;
    const page = Math.max(1, Math.floor(root.clientHeight / g.rowH) - 1), expanded = isBranch(m.n) && S.isOpen(m);
    const rtl = getComputedStyle(root).direction === "rtl", tile = g.isTile(m.i);
    const step = tile && { ArrowRight: rtl ? -1 : 1, ArrowLeft: rtl ? 1 : -1 }[e.key];
    const vert = (d) => { const j = g.vert(m.i, d); return j < 0 ? m.i : j; };
    const to = step ? m.i + step : { ArrowDown: vert(1), ArrowUp: vert(-1), Home: 0, End: S.flat.length - 1, PageDown: m.i + page, PageUp: m.i - page }[e.key];
    const dir = step || ({ ArrowUp: -1, End: -1, PageUp: -1 }[e.key] ?? 1);
    if (opts.multi && mod(e) && e.key.toLowerCase() === "a") {
      S.picked = new Set(items(S.flat));
      S.render(true);
      S.emitPick();
    } else if (opts.multi && mod(e) && e.key === " ") flip(m);
    else if (to != null) {
      const next = land(to, dir);
      if (!next) return;
      if (opts.multi && e.shiftKey) { if (S.pickFrom == null) S.pickFrom = m.n.id; S.go(next); range(next); } else S.go(next);
    } else if (e.key === "ArrowRight" && isBranch(m.n) && !expanded) S.toggle(m);
    else if (e.key === "ArrowRight" && expanded && S.flat[m.i + 1]?.parent === m) S.go(S.flat[m.i + 1]);
    else if (e.key === "ArrowLeft" && expanded) S.toggle(m);
    else if (e.key === "ArrowLeft" && m.parent) S.go(m.parent);
    else if (e.key === "Enter" || e.key === " ") S.activate(m);
    else return;
    e.preventDefault();
    if (S.act !== was && opts.onActive) opts.onActive(S.meta.get(S.act).n);
  });
}
