// index.js — kit.tiles(el, { layout, minSize, onChange }) -> { split, close, setLayout, layout, pane, destroy }
// Turns el into a tiling layout: nested row/col splits of empty .k-tiles-pane hosts the app fills (find one with pane(id)).
// Layout JSON: a leaf { id } or a node { dir: "row" | "col", sizes: [fractions summing to 1], children }. Default: { id: "main" }.
// split(id, "right" | "down", newId) and close(id) return false when refused (unknown id, duplicate newId, the only pane).
// Grips between panes drag, and ←/→ (row) or ↑/↓ (col) nudge 1rem, Home / End jump to the limits. minSize (rem, default 6) clamps both neighbours.
// Every change by split / close / grip calls onChange(layout) and fires a bubbling "change" on el, detail = layout. setLayout() and the first draw fire nothing.
import { fire } from "../../base/dom.js";
import * as tree from "./tree.js";
import { render } from "./render.js";
import { bindGrips, syncGrips } from "./grip.js";

const round = (n) => n.children
  ? { dir: n.dir, sizes: n.sizes.map((x) => Math.round(x * 1e4) / 1e4), children: n.children.map(round) }
  : { id: n.id };

export function tiles(root, { layout, minSize = 6, onChange } = {}) {
  const s = { tree: tree.validate(layout ?? { id: "main" }), min: minSize }, panes = new Map();
  root.classList.add("k-tiles");
  const draw = () => { render(root, s.tree, panes, tree.ids(s.tree)); syncGrips(root, s); };
  const get = () => round(tree.clone(s.tree));
  const changed = () => { const l = get(); onChange?.(l); fire(root, "change", l); };
  const edit = (next) => { if (!next) return false; s.tree = next; draw(); changed(); return true; };
  const unbind = bindGrips(root, s, changed);
  draw();
  return {
    split: (id, side, newId) => edit(tree.split(s.tree, id, side, newId)),
    close: (id) => edit(tree.close(s.tree, id)),
    setLayout(l) { s.tree = tree.validate(l); draw(); },
    layout: get,
    pane: (id) => panes.get(id) ?? null,
    destroy() { unbind(); root.replaceChildren(); root.classList.remove("k-tiles"); delete root.dataset.resizing; panes.clear(); },
  };
}
