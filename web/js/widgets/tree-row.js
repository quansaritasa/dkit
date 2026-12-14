// tree-row.js — draws one row of kit.tree: the built-in layout, or the page's opts.row <template>.
import { caret, el, icon } from "../base/dom.js";

export const isBranch = (n) => !!(n.children || n.lazy);

// treeRow(m, { active, selected, expanded }, opts) -> element. m is the tree's record for one node.
export function treeRow(m, { active, selected, expanded }, opts) {
  const { n } = m, branch = isBranch(n);
  const row = el("div", { className: "k-tree-item" + (active ? " k-tree-active" : ""), attrs: {
    role: "treeitem", id: m.dom, "aria-level": m.level, "aria-setsize": m.size, "aria-posinset": m.pos,
    "aria-selected": String(selected), "aria-expanded": branch ? String(expanded) : null, "aria-busy": m.busy || null } });
  row.dataset.i = m.i; row.dataset.id = n.id;
  row.style.setProperty("--lvl", m.level - 1);
  row.style.setProperty("--k-tree-i", m.i);
  const twisty = () => (branch ? caret(expanded) : el("span", { className: "k-tree-gap" }));
  const glyph = () => icon(n.icon || (branch ? "folder" : "file"));
  const acts = opts.actions?.(n);
  if (opts.row) return layoutRow(row, n, acts, opts, twisty, glyph);
  row.append(twisty());
  if (opts.icons !== false) row.append(glyph());
  row.append(el("span", { className: "k-tree-label", textContent: n.label }));
  if (acts?.length) row.append(el("span", { className: "k-tree-actions" }, ...acts));
  return row;
}

// layoutRow clones opts.row into the row and fills its slots.
function layoutRow(row, n, acts, opts, twisty, glyph) {
  const kids = opts.row.content.cloneNode(true);
  const slot = (name, node) => { const s = kids.querySelector(`[data-slot="${name}"]`); if (s) node ? s.replaceWith(node) : s.remove(); };
  slot("caret", twisty());
  slot("icon", opts.icons !== false ? glyph() : null);
  const label = kids.querySelector('[data-slot="label"]');
  if (label) label.textContent = n.label;
  const box = kids.querySelector('[data-slot="actions"]');
  if (box) acts?.length ? box.append(...acts) : box.remove();
  row.append(kids);
  return row;
}
