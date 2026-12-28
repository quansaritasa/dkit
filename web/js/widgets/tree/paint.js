// tree/paint.js — draws the on-screen rows of kit.tree and measures them. S is the tree's shared state (index.js).
// Plain rows sit by CSS (top = --k-tree-i * --k-tree-row). Wrapped rows and tiles sit where geom.js puts them, in px.
import { treeRow } from "./row.js";

const px = (v) => parseFloat(v) || 0;

export function bindPaint(S, overscan) {
  const { root, sizer, probe, tprobe, g, opts } = S;
  let start = -1, end = -1, anchor = 0, frame = 0;

  function rowEl(m) {
    const tile = g.isTile(m.i);
    const r = treeRow(m, { active: m.n.id === S.act, selected: S.isPicked(m.n.id), expanded: S.isOpen(m), dragging: S.drag?.ids.has(m.n.id), drop: S.drag?.drop === m.n.id, tile }, opts);
    if (!g.plain) r.style.top = g.top(m.i) + "px";
    if (tile) { const b = g.box(m.i); r.style.insetInlineStart = b.x + "px"; r.style.width = b.w + "px"; }
    if (opts.decorate) opts.decorate(r, m.n);
    return r;
  }

  function render(force, depth = 0) {
    if (!g.rowH) return;
    const [first, last] = g.span(root.scrollTop, root.scrollTop + root.clientHeight, overscan);
    if (!force && first === start && last === end) return;
    start = first; end = last;
    sizer.replaceChildren(...S.flat.slice(first, last).map(rowEl));
    const shift = g.learn(sizer.children, root.scrollTop); // wrap: real heights; moves the rows and keeps the view still
    if (shift != null) {
      sizer.style.height = g.total() + "px";
      for (const r of sizer.children) r.style.top = g.top(+r.dataset.i) + "px";
      if (shift) root.scrollTop += shift;
      if (depth < 3) return render(true, depth + 1);
    }
    const a = S.meta.get(S.act);
    if (a && a.i >= first && a.i < last) root.setAttribute("aria-activedescendant", a.dom);
    else root.removeAttribute("aria-activedescendant");
  }

  // Row height in px: use sizer/n for exact subpixel pitch across 100k+ rows, falling back to the 1-row probe if clamped.
  // It changes on zoom or root font-size change; keep the same row at the top by scaling scrollTop. A new width or
  // tile size re-cuts the tile lines, and wrapped rows forget their heights.
  function measure() {
    const p = probe.getBoundingClientRect().height;
    const s = g.plain && S.flat.length ? sizer.getBoundingClientRect().height / S.flat.length : 0;
    const h = s && (!p || Math.abs(s - p) < 0.5) ? s : p;
    if (!h) return;
    const cs = getComputedStyle(tprobe), t = g.tile;
    const tile = { w: px(cs.width), h: px(cs.height), gap: px(cs.marginInlineStart), step: px(cs.paddingInlineStart), pad: px(cs.paddingInlineEnd) };
    const sized = Object.keys(tile).some((k) => Math.abs(tile[k] - t[k]) > 0.01);
    const changed = !g.rowH || Math.abs(h - g.rowH) > 0.01, wide = !g.plain && root.clientWidth !== g.width;
    g.width = root.clientWidth;
    Object.assign(t, tile);
    if (g.rowH && changed && g.plain) root.scrollTop = anchor * h;
    g.rowH = h;
    const moved = changed || wide || (g.tiles && sized);
    if (g.wrap && moved) g.forget();
    if (!g.plain && moved) { g.reset(S.flat); sizer.style.height = g.total() + "px"; }
    render(moved);
  }

  function reveal(m) { // wrapped rows learn their height once drawn, which can push m out again: settle in a few passes
    for (let k = 0; g.rowH && k < 4; k++) {
      const t = g.top(m.i), b = t + g.height(m.i);
      const y = t < root.scrollTop ? t : b > root.scrollTop + root.clientHeight ? b - root.clientHeight : null;
      if (y != null) root.scrollTop = y;
      anchor = root.scrollTop / g.rowH;
      render(true);
      if (y == null || !g.wrap) break;
    }
  }

  function clear() { start = end = -1; sizer.replaceChildren(); root.removeAttribute("aria-activedescendant"); }

  root.addEventListener("scroll", () => {
    if (frame) return;
    frame = requestAnimationFrame(() => { frame = 0; if (g.rowH) anchor = root.scrollTop / g.rowH; render(); });
  }, { passive: true });
  return { render, measure, reveal, clear, stop: () => { if (frame) { cancelAnimationFrame(frame); frame = 0; } } };
}
