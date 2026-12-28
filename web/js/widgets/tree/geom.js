// tree/geom.js — where each visible node of kit.tree sits.
// The visible list is cut into lines. A line is one row (a branch, a leaf, a group header) or, with tiles on, a run of
// leaf tiles of one parent that fit side by side. Plain rows (no wrap, no tiles, the default): node i is line i at
// i * rowH, all maths, no arrays, so 100k+ rows cost nothing. Otherwise tops are prefix sums over the lines: a wrapped
// row is measured once drawn and kept by node id (rows never drawn count as one line); a tile line is a tile plus the gap.
// isTile(m): may this node draw as a tile (a leaf that is not a header).
export function geom(wrap, tiles, isTile) {
  let n = 0, L = 0, flat = [], first = new Int32Array(1), line = new Int32Array(0), tl = new Uint8Array(0), tops = new Float64Array(1);
  const size = new Map(); // node id -> measured px height of a wrapped row
  const g = {
    wrap, tiles, rowH: 0, width: 0,
    tile: { w: 0, h: 0, gap: 0, step: 0, pad: 0 }, // px: min tile width, tile height, gap, indent per level, row inset
    get plain() { return !g.wrap && !g.tiles; },
    // the visible list or the width changed: rebuild the lines and the sums
    reset(list) {
      flat = list; n = list.length;
      if (g.plain) { L = n; return; }
      first = new Int32Array(n + 1); line = new Int32Array(n); tl = new Uint8Array(n + 1); L = 0;
      for (let i = 0; i < n; i++) {
        const m = list[i], t = g.tiles && isTile(m);
        if (!(t && i && tl[L - 1] && list[i - 1].parent === m.parent && i - first[L - 1] < g.cols(m.level))) { first[L] = i; tl[L++] = t ? 1 : 0; }
        line[i] = L - 1;
      }
      first[L] = n;
      sum(0);
    },
    // tiles that fit one line at this level
    cols(level) {
      const t = g.tile;
      return t.w ? Math.max(1, Math.floor((g.width - 2 * t.pad - (level - 1) * t.step + t.gap) / (t.w + t.gap))) : 1;
    },
    isTile: (i) => !g.plain && !!tl[line[i]],
    // a tile's x and width in px (tiles stretch to fill the line), or null for a row
    box(i) {
      if (!g.isTile(i)) return null;
      const t = g.tile, m = flat[i], c = g.cols(m.level), x = t.pad + (m.level - 1) * t.step;
      const w = (g.width - x - t.pad - (c - 1) * t.gap) / c;
      return { x: x + (i - first[line[i]]) * (w + t.gap), w };
    },
    top: (i) => (g.plain ? i * g.rowH : tops[line[i]]),
    height: (i) => (g.plain ? g.rowH : tops[line[i] + 1] - tops[line[i]]),
    total: () => (g.plain ? n * g.rowH : tops[L]),
    // the nodes on the lines that cover y0..y1, plus `over` lines each side: [first, end)
    span(y0, y1, over) {
      const a = Math.max(0, at(y0) - over), b = Math.min(L, at(y1) + 1 + over);
      return g.plain ? [a, b] : [first[a], first[b]];
    },
    // the node d lines up or down from node i, in the same column where it can; -1 past either end
    vert(i, d) {
      if (g.plain) return i + d;
      const l = line[i] + d;
      return l < 0 || l >= L ? -1 : Math.min(first[l] + i - first[line[i]], first[l + 1] - 1);
    },
    // Measure drawn rows. Returns how far the lines above y moved (to keep the view still), or null if no height changed.
    learn(rows, y) {
      if (!g.wrap) return null;
      let from = L, shift = 0;
      for (const r of rows) {
        const i = +r.dataset.i, l = line[i];
        if (tl[l]) continue;
        const h = r.getBoundingClientRect().height, old = tops[l + 1] - tops[l];
        if (!h || Math.abs(h - old) < 0.5) continue;
        size.set(flat[i].n.id, h);
        from = Math.min(from, l);
        if (tops[l] < y) shift += h - old;
      }
      if (from === L) return null;
      sum(from);
      return shift;
    },
    // widths or the font changed: every measured height is stale
    forget() { size.clear(); if (!g.plain) sum(0); },
  };
  // index of the line that covers y (L when y is past the end)
  function at(y) {
    if (g.plain) return Math.floor(y / g.rowH);
    let lo = 0, hi = L;
    while (lo < hi) { const mid = (lo + hi) >> 1; if (tops[mid + 1] <= y) lo = mid + 1; else hi = mid; }
    return lo;
  }
  function sum(from) {
    if (tops.length !== L + 1) { tops = new Float64Array(L + 1); from = 0; }
    for (let l = from; l < L; l++) tops[l + 1] = tops[l] + (tl[l] ? g.tile.h + g.tile.gap : size.get(flat[first[l]].n.id) ?? g.rowH);
  }
  return g;
}
