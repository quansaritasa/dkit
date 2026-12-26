// vtable-select.js — row selection for vtable: click, Ctrl/Cmd+click, Shift+click, arrows, Space, Ctrl+A, checkbox column.
// Selection is kept by row key (rowKey(row), default the row object), so it survives sorting and scrolling.
import { el, fire } from "../../base/dom.js";
import { t } from "../../base/text.js";

export function selectable(ctx) {
  const { opts } = ctx, multi = opts.select === "multi";
  const keys = new Set(), keyOf = (r) => (opts.rowKey ? opts.rowKey(r) : r);
  let anchor = 0, all = null;

  const selected = () => (ctx.all ? ctx.all() : ctx.view).filter((r) => keys.has(keyOf(r))); // nested rows: folded rows stay selected
  const changed = () => { ctx.paint(); const rows = selected(); fire(ctx.root, "change", rows); if (opts.onSelect) opts.onSelect(rows); };
  const quiet = (e) => e.stopPropagation(); // the grid reports the rows; its own checkboxes stay silent
  const only = (i) => { if (!ctx.view.length) return; keys.clear(); keys.add(keyOf(ctx.view[i])); anchor = i; };
  const range = (a, b) => {
    const n = ctx.view.length;
    keys.clear();
    if (!n) return;
    const lo = Math.max(0, Math.min(a, b)), hi = Math.min(n - 1, Math.max(a, b));
    for (let i = lo; i <= hi; i++) keys.add(keyOf(ctx.view[i]));
  };
  const toggle = (i) => { if (!ctx.view.length) return; const k = keyOf(ctx.view[i]); if (!keys.delete(k)) keys.add(k); anchor = i; };

  ctx.clicks.push((e, { r }) => {
    if (e.target.closest(".k-check")) toggle(r);
    else if (multi && e.shiftKey) range(anchor, r);
    else if (multi && (e.ctrlKey || e.metaKey)) toggle(r);
    else only(r);
    changed();
  });
  ctx.keys.push((e) => {
    if (!ctx.view.length) return false;
    const { r } = ctx.active;
    if (e.key === " ") { if (multi) toggle(r); else only(r); }
    else if (multi && (e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "a") range(0, ctx.view.length - 1);
    else return false;
    changed();
    return true;
  });
  ctx.moved.push((e) => {
    if (multi && e.shiftKey) range(anchor, ctx.active.r);
    else only(ctx.active.r);
    changed();
  });
  ctx.decorate.push((tr, row) => {
    const on = keys.has(keyOf(row));
    tr.setAttribute("aria-selected", on);
    const box = tr.querySelector(".k-check");
    if (box) box.checked = on;
  });

  const column = multi && opts.checkbox !== false ? {
    fixed: true, width: 2.75, label: "",
    render: () => el("input", { type: "checkbox", className: "k-check", tabIndex: -1, ariaLabel: t("selectRow"), onchange: quiet }),
    head: () => (all = el("input", { type: "checkbox", className: "k-check", ariaLabel: t("selectAllRows"), onchange: quiet, onclick: () => { if (all.checked) range(0, ctx.view.length - 1); else keys.clear(); changed(); } })),
  } : null;

  return {
    column,
    sync() { // header checkbox: checked when every visible row is selected, indeterminate when some are
      const n = ctx.view.length;
      if (anchor >= n) anchor = Math.max(0, n - 1);
      if (!all) return;
      let hit = 0;
      if (keys.size && n) for (let i = 0; i < n; i++) if (keys.has(keyOf(ctx.view[i]))) hit++;
      all.checked = n > 0 && hit === n;
      all.indeterminate = hit > 0 && hit < n;
    },
    api: { selected, clearSelection() { keys.clear(); changed(); } },
    set(rows) { keys.clear(); (rows || []).forEach((r) => keys.add(keyOf(r))); ctx.paint(); },
  };
}
