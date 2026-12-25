// vtable-edit.js — cell editing for vtable columns with `editable: true`.
// Double-click, Enter or F2 opens an editor; Enter or blur commits, Escape cancels.
// opts.onEdit(row, key, value, old) runs before the row is changed; return false to reject. A `num` column only accepts numbers.
import { el } from "../../base/dom.js";

export function editable(ctx) {
  const { opts, cols } = ctx;
  let ed = null;

  function start(r, c) {
    const col = cols[c], row = ctx.view[r], td = ctx.cellAt(r, c);
    if (ed || !col || !col.editable || !row || !td) return;
    const old = row[col.key];
    const input = el("input", { className: "k-vtable-editor", value: old ?? "", ariaLabel: col.label || col.key, attrs: { inputmode: col.num ? "decimal" : null } });
    ed = { r, col, row, old, input };
    td.replaceChildren(input);
    input.focus();
    input.select();
    input.addEventListener("keydown", (e) => {
      e.stopPropagation();
      if (e.key === "Enter") end(true, true);
      else if (e.key === "Escape") end(false, true);
    });
    input.addEventListener("change", (e) => e.stopPropagation());
    input.addEventListener("blur", () => end(true, false));
  }

  function end(commit, refocus = true) {
    if (!ed) return;
    const { r, col, row, old, input } = ed;
    ed = null; // first, so the blur caused by the re-render below is a no-op
    if (commit) {
      const text = input.value, value = col.num ? Number(text) : text;
      const valid = !col.num || (text.trim() !== "" && Number.isFinite(value));
      if (valid && value !== old && !(opts.onEdit && opts.onEdit(row, col.key, value, old) === false)) row[col.key] = value;
    }
    ctx.refreshRow(r);
    if (refocus) ctx.body.focus({ preventScroll: true });
  }

  ctx.endEdit = () => end(true, false);
  ctx.keys.push((e) => {
    if (e.key !== "Enter" && e.key !== "F2") return false;
    const col = cols[ctx.active.c];
    if (!col || !col.editable) return false;
    start(ctx.active.r, ctx.active.c);
    return true;
  });
  ctx.sizer.addEventListener("dblclick", (e) => { const h = ctx.hit(e); if (h && !e.target.closest(".k-vtable-editor")) start(h.r, h.c); });
}
