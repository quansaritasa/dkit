// keys.js — vtable body keyboard: arrows, Home/End (Ctrl: grid corners), PageUp/Down, Enter calls onRow.
// Feature modules (select, tree, edit) claim keys first through ctx.keys; the active cell moves through ctx.setActive.
export function keyboard(ctx) {
  const { body, sizer, opts, cols } = ctx;
  body.addEventListener("keydown", (e) => {
    if (e.target !== body) return; // an open cell editor handles its own keys
    if (ctx.keys.some((f) => f(e))) return e.preventDefault();
    const n = ctx.view.length;
    if (!n || !ctx.rowH) return;
    const { r, c } = ctx.active, last = cols.length - 1, mod = e.ctrlKey || e.metaKey;
    if (e.key === "Enter" && opts.onRow && !cols[c]?.editable) { e.preventDefault(); opts.onRow(ctx.view[r], sizer.querySelector(`[data-i="${r}"]`)); return; }
    const page = Math.max(1, Math.floor(body.clientHeight / ctx.rowH) - 2 - ctx.pinned);
    const to = { ArrowDown: [r + 1, c], ArrowUp: [r - 1, c], ArrowRight: [r, c + 1], ArrowLeft: [r, c - 1], PageDown: [r + page, c], PageUp: [r - page, c], Home: mod ? [0, 0] : [r, 0], End: mod ? [n - 1, last] : [r, last] }[e.key];
    if (!to) return;
    e.preventDefault();
    ctx.setActive(to[0], to[1]);
    if (ctx.active.r !== r) ctx.moved.forEach((f) => f(e));
  });
}
