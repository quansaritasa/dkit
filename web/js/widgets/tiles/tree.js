// tree.js — pure layout-tree ops for kit.tiles. No DOM. A tree is a leaf { id } or a node { dir: "row"|"col", sizes, children }.
// Every op returns a new tree, or null when refused. Sizes are fractions that sum to 1.
const isNode = (n) => n && Array.isArray(n.children);

export function validate(tree) {
  const seen = new Set();
  const walk = (n) => {
    if (!n || typeof n !== "object") throw new Error("tiles: a tree node must be an object");
    if (!isNode(n)) {
      if (typeof n.id !== "string" || !n.id) throw new Error("tiles: a pane needs a non-empty string id");
      if (seen.has(n.id)) throw new Error("tiles: duplicate id " + n.id);
      seen.add(n.id);
      return { id: n.id };
    }
    if (n.dir !== "row" && n.dir !== "col") throw new Error('tiles: dir must be "row" or "col"');
    if (!n.children.length) throw new Error("tiles: a node needs children");
    let sizes = n.sizes ?? n.children.map(() => 1);
    if (!Array.isArray(sizes) || sizes.length !== n.children.length || sizes.some((s) => !(typeof s === "number" && s > 0 && Number.isFinite(s)))) throw new Error("tiles: sizes must be positive numbers, one per child");
    const sum = sizes.reduce((a, b) => a + b, 0);
    sizes = sizes.map((s) => s / sum);
    return { dir: n.dir, sizes, children: n.children.map(walk) };
  };
  return walk(tree);
}

export const clone = (tree) => JSON.parse(JSON.stringify(tree));

export function ids(tree) {
  return isNode(tree) ? tree.children.flatMap(ids) : [tree.id];
}

const norm = (sizes) => { const s = sizes.reduce((a, b) => a + b, 0); return sizes.map((x) => x / s); };

export function split(tree, id, side, newId) {
  const dir = side === "right" ? "row" : side === "down" ? "col" : null;
  if (!dir || typeof newId !== "string" || !newId || !ids(tree).includes(id) || ids(tree).includes(newId)) return null;
  const walk = (n) => {
    if (!isNode(n)) return n.id === id ? { dir, sizes: [0.5, 0.5], children: [n, { id: newId }] } : n;
    const i = n.children.findIndex((c) => !isNode(c) && c.id === id);
    if (i >= 0 && n.dir === dir) {
      const sizes = [...n.sizes], half = sizes[i] / 2;
      sizes[i] = half; sizes.splice(i + 1, 0, half);
      const children = [...n.children]; children.splice(i + 1, 0, { id: newId });
      return { dir, sizes, children };
    }
    return { dir: n.dir, sizes: n.sizes, children: n.children.map(walk) };
  };
  return clone(walk(tree));
}

export function close(tree, id) {
  if (!isNode(tree) || !ids(tree).includes(id)) return null;
  const walk = (n) => {
    if (!isNode(n)) return n;
    const keep = n.children.map((c, i) => [c, i]).filter(([c]) => isNode(c) || c.id !== id);
    let kids = keep.map(([c]) => walk(c)), sizes = keep.map(([, i]) => n.sizes[i]);
    if (kids.length === 1) return kids[0];
    // a child collapsed into a same-dir node merges into this one
    const mergedKids = [], mergedSizes = [];
    kids.forEach((c, i) => {
      if (isNode(c) && c.dir === n.dir) { c.children.forEach((g, j) => { mergedKids.push(g); mergedSizes.push(sizes[i] * c.sizes[j]); }); }
      else { mergedKids.push(c); mergedSizes.push(sizes[i]); }
    });
    return { dir: n.dir, sizes: norm(mergedSizes), children: mergedKids };
  };
  return clone(walk(tree));
}
