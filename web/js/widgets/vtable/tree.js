// tree.js — nested rows for vtable: opts.children(row) gives a row's child rows; a toggle in the first data column opens and folds them.
// ctx.view stays a flat list of plain rows (open branches only), so select, edit and onRow work unchanged.
// Open rows are kept by row key (opts.rowKey), so they stay open across sorting and setRows. Sorting orders siblings within each parent.
import { el, fire } from "../../base/dom.js";

export function nested(ctx, first) {
  const { opts, root, sizer } = ctx, keyOf = (r) => (opts.rowKey ? opts.rowKey(r) : r);
  const open = new Set(opts.expanded || []);
  let info = new Map(), all = [];
  root.setAttribute("role", "treegrid");

  // Every row goes in `all` (selection keeps folded rows); only rows under open parents go in the view.
  function flat(rows, order) {
    const view = [];
    info = new Map();
    all = [];
    const walk = (list, depth, parent, shown) => {
      const kids = shown ? order(list) : list;
      kids.forEach((row, k) => {
        const sub = opts.children(row), has = !!(sub && sub.length);
        info.set(row, { depth, parent, has, pos: k + 1, size: kids.length });
        all.push(row);
        if (shown) view.push(row);
        if (has) walk(sub, depth + 1, row, shown && open.has(keyOf(row)));
      });
    };
    walk(rows, 0, null, true);
    return view;
  }

  // Open or fold a row the user acted on, keep it the active row, and tell the page.
  function set(row, on) {
    if (on === open.has(keyOf(row))) return;
    if (on) open.add(keyOf(row)); else open.delete(keyOf(row));
    ctx.reset();
    ctx.setActive(ctx.view.indexOf(row), ctx.active.c);
    fire(root, "toggle", { row, open: on });
  }

  ctx.decorate.push((tr, row) => {
    const d = info.get(row), td = tr.children[first];
    if (!d || !td) return;
    tr.setAttribute("aria-level", d.depth + 1);
    tr.setAttribute("aria-setsize", d.size);
    tr.setAttribute("aria-posinset", d.pos);
    if (d.has) tr.setAttribute("aria-expanded", open.has(keyOf(row))); else tr.removeAttribute("aria-expanded");
    td.classList.add("k-vtable-tree");
    td.style.setProperty("--k-vtable-depth", d.depth);
    if (!td.querySelector(":scope > .k-vtable-toggle")) td.prepend(el("span", { className: "k-vtable-toggle", attrs: { "aria-hidden": "true" } }));
  });
  // Registered before the grid's own click handler, so a toggle click opens or folds without selecting or calling onRow.
  sizer.addEventListener("click", (e) => {
    const t = e.target instanceof Element ? e.target.closest(".k-vtable-toggle") : null, row = t && ctx.view[+t.closest(".k-vtable-row").dataset.i];
    if (!row || !info.get(row)?.has) return;
    e.stopImmediatePropagation();
    set(row, !open.has(keyOf(row)));
  });
  // On the toggle column: ArrowRight opens, ArrowLeft folds or goes to the parent row. Elsewhere arrows move cells.
  ctx.keys.push((e) => {
    const { r, c } = ctx.active, row = ctx.view[r], d = row && info.get(row);
    if (!d || c !== first || e.ctrlKey || e.metaKey || e.altKey || e.shiftKey) return false;
    const isOpen = open.has(keyOf(row));
    if (e.key === "ArrowRight" && d.has && !isOpen) set(row, true);
    else if (e.key === "ArrowLeft" && d.has && isOpen) set(row, false);
    else if (e.key === "ArrowLeft" && d.parent) { ctx.setActive(ctx.view.indexOf(d.parent), c); ctx.moved.forEach((f) => f(e)); }
    else return false;
    return true;
  });

  // The page asked: no event, no scroll. The active row stays on the same row, or on its nearest shown parent if folded away.
  function program(key, on) {
    let row = ctx.view[ctx.active.r];
    if (on) open.add(key); else open.delete(key);
    ctx.reset();
    while (row && ctx.view.indexOf(row) < 0) row = info.get(row)?.parent;
    if (row) { ctx.active.r = ctx.view.indexOf(row); ctx.paint(); }
  }
  return {
    flat,
    all: () => all,
    api: { expand: (key) => program(key, true), collapse: (key) => program(key, false) },
  };
}
