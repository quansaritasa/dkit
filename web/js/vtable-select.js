// vtable-select.js — row selection for vtable: click, Ctrl/Cmd+click, Shift+click, arrows, Space, Ctrl+A, checkbox column.
// Selection is kept by row key (rowKey(row), default the row object), so it survives sorting and scrolling.
import { el } from "./core.js";

export function selectable(ctx) {
  const { opts } = ctx, multi = opts.select === "multi";
  const keys = new Set(), keyOf = (r) => (opts.rowKey ? opts.rowKey(r) : r);
  let anchor = 0, all = null;

  const selected = () => ctx.view.filter((r) => keys.has(keyOf(r)));
  const changed = () => { ctx.paint(); if (opts.onSelect) opts.onSelect(selected()); };
  const only = (i) => { keys.clear(); keys.add(keyOf(ctx.view[i])); anchor = i; };
  const range = (a, b) => { keys.clear(); for (let i = Math.min(a, b); i <= Math.max(a, b); i++) keys.add(keyOf(ctx.view[i])); };
  const toggle = (i) => { const k = keyOf(ctx.view[i]); if (!keys.delete(k)) keys.add(k); anchor = i; };

  ctx.clicks.push((e, { r }) => {
    if (e.target.closest(".k-check")) toggle(r);
    else if (multi && e.shiftKey) range(anchor, r);
    else if (multi && (e.ctrlKey || e.metaKey)) toggle(r);
    else only(r);
    changed();
  });
  ctx.keys.push((e) => {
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
    render: () => el("input", { type: "checkbox", className: "k-check", tabIndex: -1, ariaLabel: "Select row" }),
    head: () => (all = el("input", { type: "checkbox", className: "k-check", ariaLabel: "Select all rows", onclick: () => { if (all.checked) range(0, ctx.view.length - 1); else keys.clear(); changed(); } })),
  } : null;

  return {
    column,
    sync() { // header checkbox: checked when every row is selected, indeterminate when some are
      if (!all) return;
      const n = ctx.view.length;
      all.checked = n > 0 && keys.size >= n;
      all.indeterminate = keys.size > 0 && keys.size < n;
    },
    api: { selected, clearSelection() { keys.clear(); changed(); } },
  };
}
