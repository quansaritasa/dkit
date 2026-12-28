// tree-row.js — draws one row of kit.tree: the built-in layout, or the page's opts.row <template>.
import { caret, el, icon, iconNames } from "../../base/dom.js";
import { fileGlyph, folderGlyph, hasFiles } from "./fileglyph.js";

export const isBranch = (n) => !!(n.children || n.lazy);
const svgName = new Set(iconNames);

// rowIcon: a kit icon name draws the svg, any other text (an emoji) draws as a glyph.
// icons: "emoji" gives folders 🗂/📂 and files the glyph of their label's kind (fileglyph.js).
function rowIcon(m, branch, opts) {
  const { n } = m;
  if (!n.icon && opts.icons === "emoji") {
    if (branch && n.children && m.empty == null) m.empty = !hasFiles(n);
    return glyph(branch ? folderGlyph(!!m.empty) : fileGlyph(n.label));
  }
  const name = n.icon || (branch ? "folder" : "file");
  return svgName.has(name) ? icon(name) : glyph(name);
}
const glyph = (text) => el("span", { className: "k-icon k-icon-glyph", textContent: text, attrs: { "aria-hidden": "true" } });

// treeRow(m, { active, selected, expanded, dragging, drop, tile }, opts) -> element. m is the tree's record for one node.
// A header node draws as a plain heading row; a tile drops the caret gap and stacks its icon over its name (CSS).
export function treeRow(m, { active, selected, expanded, dragging, drop, tile }, opts) {
  const { n } = m, branch = isBranch(n);
  if (n.header) return headRow(m);
  const row = el("div", { className: "k-tree-item" + (tile ? " k-tree-tile" : "") + (active ? " k-tree-active" : ""), attrs: {
    role: "treeitem", id: m.dom, "aria-level": m.level, "aria-setsize": m.size, "aria-posinset": m.pos,
    "aria-selected": String(selected), "aria-expanded": branch ? String(expanded) : null, "aria-busy": m.busy ? "true" : null, "data-dragging": !!dragging, "data-drop": !!drop } });
  row.dataset.i = m.i; row.dataset.id = n.id;
  row.style.setProperty("--lvl", m.level - 1);
  row.style.setProperty("--k-tree-i", m.i);
  const twisty = () => (branch ? caret(expanded) : el("span", { className: "k-tree-gap" }));
  const glyph = () => rowIcon(m, branch, opts);
  const acts = opts.actions?.(n);
  if (opts.row) return layoutRow(row, n, acts, opts, twisty, glyph);
  if (!tile) row.append(twisty());
  if (opts.icons !== false) row.append(glyph());
  row.append(el("span", { className: "k-tree-label", textContent: n.label }));
  if (acts?.length) row.append(el("span", { className: "k-tree-actions" }, ...acts));
  return row;
}

function headRow(m) {
  const { n } = m, row = el("div", { className: "k-tree-head", attrs: { role: "presentation", id: m.dom } });
  row.dataset.i = m.i; row.dataset.id = n.id;
  row.style.setProperty("--lvl", m.level - 1);
  row.style.setProperty("--k-tree-i", m.i);
  if (n.icon) row.append(svgName.has(n.icon) ? icon(n.icon) : glyph(n.icon));
  row.append(n.label);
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
