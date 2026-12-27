// tree/geom.js — where each visible row of kit.tree sits.
// Fixed rows (the default): row i is at i * rowH, all maths, no arrays, so 100k+ rows cost nothing.
// Wrapped rows (opts.wrap): a long name wraps, so rows differ in height. Each drawn row is measured and its height
// kept by node id; rows never drawn count as one line. Tops are prefix sums over the visible list.
export function geom(wrap) {
  let n = 0, tops = new Float64Array(1), ids = [];
  const size = new Map(); // node id -> measured px height (wrap only)
  const g = {
    wrap, rowH: 0,
    // the visible list changed: rebuild the sums
    reset(flat) {
      n = flat.length;
      if (!wrap) return;
      ids = flat.map((m) => m.n.id);
      sum(0);
    },
    top: (i) => (wrap ? tops[i] : i * g.rowH),
    height: (i) => (wrap ? tops[i + 1] - tops[i] : g.rowH),
    total: () => (wrap ? tops[n] : n * g.rowH),
    // index of the row that covers y (n when y is past the end)
    at(y) {
      if (!wrap) return Math.floor(y / g.rowH);
      let lo = 0, hi = n;
      while (lo < hi) { const mid = (lo + hi) >> 1; if (tops[mid + 1] <= y) lo = mid + 1; else hi = mid; }
      return lo;
    },
    // Measure drawn rows. Returns how far the rows above y moved (to keep the view still), or null if no height changed.
    learn(rows, y) {
      if (!wrap) return null;
      let from = n, shift = 0;
      for (const r of rows) {
        const i = +r.dataset.i, h = r.getBoundingClientRect().height, old = tops[i + 1] - tops[i];
        if (!h || Math.abs(h - old) < 0.5) continue;
        size.set(ids[i], h);
        from = Math.min(from, i);
        if (tops[i] < y) shift += h - old;
      }
      if (from === n) return null;
      sum(from);
      return shift;
    },
    // widths or the font changed: every measured height is stale
    forget() { size.clear(); if (wrap) sum(0); },
  };
  function sum(from) {
    if (tops.length !== n + 1) { tops = new Float64Array(n + 1); from = 0; }
    for (let i = from; i < n; i++) tops[i + 1] = tops[i] + (size.get(ids[i]) ?? g.rowH);
  }
  return g;
}
