// vtable.js — virtualized data grid: only the visible rows are in the DOM, so 100k+ rows stay fast.
// Every size is rem (--k-vtable-row, column widths), so browser zoom and root font size scale it with no JS.
// JS measures the rendered row height in px only for the scroll -> row index maths, and re-measures on any resize.
// Features live in select.js, resize.js and edit.js. With select, .value is the chosen rows and "change" fires with them; "sort" fires on a header click.
import { el, fire } from "../../base/dom.js";
import { editable } from "./edit.js";
import { resizable } from "./resize.js";
import { selectable } from "./select.js";

// vtable(columns, rows, opts) -> element (.setRows(rows), .scrollToIndex(i), .selected(), .clearSelection(), .columnWidths())
// columns: [{ key, label, num, width, editable, format(value, row) -> string | Node }]
//   width: number = rem, "8rem", or "2fr" (flexible, never narrower than 8rem). Default "1fr".
// opts: { sortable, resize: true, pin: n (first n columns stay put on horizontal scroll),
//   select: "single" | "multi" (multi adds a checkbox column; checkbox: false hides it), rowKey(row),
//   onRow(row, rowEl), onSelect(rows), onEdit(row, key, value, old) -> false rejects, overscan }
// Keyboard: arrows, Home/End (Ctrl: grid corners), PageUp/Down, Space, Ctrl+A, Enter/F2 edits the active cell.
// Give it a height with --k-vtable-h (default 24rem) or k-fill.
const collator = new Intl.Collator(undefined, { numeric: true });
const cmp = (a, b) => (typeof a === "number" && typeof b === "number" ? a - b : collator.compare(String(a ?? ""), String(b ?? "")));
const FR_MIN = 8; // rem
let vtUid = 0;
const remOf = (w) => (typeof w === "number" ? w : /rem$/.test(w) ? parseFloat(w) : FR_MIN);
const track = (w) => (typeof w === "number" ? `${w}rem` : /fr$/.test(w) ? `minmax(${FR_MIN}rem, ${w})` : w);

export function vtable(columns, rows, opts = {}) {
  const prefix = `k-vt-${++vtUid}-`, overscan = opts.overscan ?? 6;
  const ctx = { opts, view: rows, rowH: 0, active: { r: 0, c: 0 }, decorate: [], keys: [], clicks: [], moved: [] };
  const sel = opts.select ? selectable(ctx) : null;
  const cols = (ctx.cols = sel && sel.column ? [sel.column, ...columns] : columns);
  const pin = opts.pin ? opts.pin + cols.length - columns.length : 0;
  const widths = (ctx.widths = cols.map((c, i) => (i < pin && /fr$/.test(c.width ?? "1fr") ? FR_MIN : c.width ?? "1fr")));
  let sort = null, start = -1, end = -1, anchor = 0, frame = 0;

  const pinCls = (i) => (i < pin ? " k-vtable-pin" + (i === pin - 1 ? " k-vtable-pin-end" : "") : "");
  const stick = (node, i) => { if (i < pin) node.style.left = `var(--k-vtable-pin-${i})`; return node; };
  const th = (c, i) => stick(el("div", { className: "k-vtable-th" + (c.num ? " k-num" : "") + pinCls(i), attrs: { role: "columnheader", "data-col": i, "aria-sort": opts.sortable && !c.fixed ? "none" : null, tabindex: opts.sortable && !c.fixed ? "0" : null } }, c.head ? c.head() : c.label), i);
  const head = el("div", { className: "k-vtable-head", attrs: { role: "row", "aria-rowindex": 1 } }, ...cols.map(th));
  const sizer = el("div", { className: "k-vtable-sizer", attrs: { role: "rowgroup" } });
  const probe = el("div", { className: "k-vtable-probe", attrs: { "aria-hidden": "true" } });
  const body = el("div", { className: "k-vtable-body", attrs: { tabindex: "0" } }, head, sizer);
  const root = el("div", { className: opts.onRow ? "k-vtable k-vtable-click" : "k-vtable", attrs: { role: "grid", "aria-rowcount": rows.length + 1, "aria-colcount": cols.length, "aria-multiselectable": opts.select === "multi" || null } }, probe, body);
  Object.assign(ctx, { root, head, body, sizer });

  function applyWidths() {
    root.style.setProperty("--k-vtable-cols", widths.map(track).join(" "));
    root.style.setProperty("--k-vtable-w", widths.reduce((a, w) => a + remOf(w), 0) + "rem");
    let left = 0;
    widths.forEach((w, i) => { root.style.setProperty(`--k-vtable-pin-${i}`, left + "rem"); left += remOf(w); });
  }
  ctx.setWidth = (i, rem) => { widths[i] = rem; applyWidths(); };

  const cell = (c, i, r, rowIdx) => {
    const out = c.render ? c.render(r) : c.format ? c.format(r[c.key], r) : r[c.key];
    const td = el("div", { id: `${prefix}${rowIdx}-${i}`, className: "k-vtable-cell" + (c.num ? " k-num" : "") + pinCls(i), attrs: { role: "gridcell" } }, out instanceof Node ? out : String(out ?? ""));
    td.dataset.c = i;
    return stick(td, i);
  };
  const paintRow = (tr, r, i) => ctx.decorate.forEach((f) => f(tr, r, i));
  const rowEl = (r, i) => {
    const tr = el("div", { className: "k-vtable-row", attrs: { role: "row", "aria-rowindex": i + 2 } }, ...cols.map((c, k) => cell(c, k, r, i)));
    tr.dataset.i = i;
    tr.style.setProperty("--k-vtable-i", i);
    paintRow(tr, r, i);
    return tr;
  };
  ctx.decorate.push((tr, _, i) => [...tr.children].forEach((td, k) => {
    const on = i === ctx.active.r && k === ctx.active.c;
    td.classList.toggle("k-vtable-active", on);
    if (on) body.setAttribute("aria-activedescendant", td.id);
  }));
  ctx.paint = () => {
    [...sizer.children].forEach((tr) => { const i = +tr.dataset.i; if (i < ctx.view.length) paintRow(tr, ctx.view[i], i); });
    if (sel) sel.sync();
  };
  ctx.refreshRow = (i) => { const tr = sizer.querySelector(`[data-i="${i}"]`); if (tr && i < ctx.view.length) tr.replaceWith(rowEl(ctx.view[i], i)); };
  ctx.cellAt = (r, c) => { const tr = sizer.querySelector(`[data-i="${r}"]`); return tr && tr.children[c]; };
  ctx.hit = (e) => { const td = e.target instanceof Element ? e.target.closest(".k-vtable-cell") : null; return td ? { r: +td.parentElement.dataset.i, c: +td.dataset.c } : null; };

  function render(force) {
    if (!ctx.rowH) return;
    const first = Math.max(0, Math.floor(body.scrollTop / ctx.rowH) - overscan);
    const last = Math.min(ctx.view.length, Math.ceil((body.scrollTop + body.clientHeight) / ctx.rowH) + overscan);
    if (!force && first === start && last === end) return;
    if (ctx.endEdit) ctx.endEdit();
    start = first; end = last;
    sizer.replaceChildren(...ctx.view.slice(first, last).map((r, k) => rowEl(r, first + k)));
    if (ctx.active.r < first || ctx.active.r >= last) body.removeAttribute("aria-activedescendant");
  }

  // Row height in px: use sizer/n for exact subpixel pitch across 100k+ rows, falling back to the 1-row probe if clamped.
  // It changes on zoom or root font-size change; keep the same row at the top by scaling scrollTop by the same ratio.
  function layout(force) {
    const n = ctx.view.length;
    sizer.style.setProperty("--k-vtable-n", n);
    if (!n) {
      if (ctx.endEdit) ctx.endEdit();
      start = end = -1;
      sizer.replaceChildren();
      body.removeAttribute("aria-activedescendant");
      if (sel) sel.sync();
      return;
    }
    const p = probe.getBoundingClientRect().height;
    const s = sizer.getBoundingClientRect().height / n;
    const h = s && (!p || Math.abs(s - p) < 0.5) ? s : p;
    if (!h) return;
    const changed = !ctx.rowH || Math.abs(h - ctx.rowH) > 0.01;
    if (ctx.rowH && changed) body.scrollTop = anchor * h;
    ctx.rowH = h;
    render(force || changed);
    if (sel) sel.sync();
  }

  function setRows(next) {
    if (ctx.endEdit) ctx.endEdit();
    ctx.view = sort ? [...next].sort((a, b) => sort.dir * cmp(a[sort.key], b[sort.key])) : next;
    ctx.active.r = Math.min(ctx.active.r, Math.max(0, ctx.view.length - 1));
    root.setAttribute("aria-rowcount", ctx.view.length + 1);
    layout(true);
  }

  function sortBy(node) {
    const key = cols[node.dataset.col].key;
    const dir = !sort || sort.key !== key ? -1 : sort.dir === -1 ? 1 : 0; // DESC, then ASC, then unsorted
    sort = dir ? { key, dir } : null;
    head.querySelectorAll("[aria-sort]").forEach((x) => x.setAttribute("aria-sort", "none"));
    if (dir) node.setAttribute("aria-sort", dir === 1 ? "ascending" : "descending");
    setRows(root.rows);
    anchor = 0;
    body.scrollTop = 0;
    fire(root, "sort", { column: node.dataset.col - cols.length + columns.length, direction: node.getAttribute("aria-sort") });
  }

  function setActive(r, c) {
    const n = ctx.view.length, H = ctx.rowH;
    if (!n) return;
    ctx.active = { r: Math.max(0, Math.min(r, n - 1)), c: Math.max(0, Math.min(c, cols.length - 1)) };
    if (ctx.active.r * H < body.scrollTop) body.scrollTop = ctx.active.r * H; // the sticky header covers one row-height
    else if ((ctx.active.r + 2) * H > body.scrollTop + body.clientHeight) body.scrollTop = (ctx.active.r + 2) * H - body.clientHeight;
    if (H) anchor = body.scrollTop / H;
    render();
    ctx.paint();
    const td = ctx.cellAt(ctx.active.r, ctx.active.c);
    if (td) td.scrollIntoView({ block: "nearest", inline: "nearest" });
  }

  root.rows = rows;
  root.setRows = (next) => { root.rows = next; setRows(next); };
  root.scrollToIndex = (i) => {
    if (!ctx.rowH) layout();
    if (!ctx.view.length || !ctx.rowH) return;
    const idx = Math.max(0, Math.min(i, ctx.view.length - 1));
    anchor = idx;
    body.scrollTop = idx * ctx.rowH;
  };
  root.columnWidths = () => widths.map(remOf);
  if (sel) Object.defineProperty(Object.assign(root, sel.api), "value", { get: sel.api.selected, set: sel.set });

  body.addEventListener("scroll", () => {
    if (frame) return;
    frame = requestAnimationFrame(() => { frame = 0; if (ctx.rowH) anchor = body.scrollTop / ctx.rowH; render(); });
  }, { passive: true });
  head.addEventListener("click", (e) => { const t = e.target instanceof Element ? e.target : null; const node = t && t.closest("[aria-sort]"); if (node && !t.closest(".k-vtable-grip")) sortBy(node); });
  head.addEventListener("keydown", (e) => { if (e.target.hasAttribute("aria-sort") && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); sortBy(e.target); } });
  sizer.addEventListener("click", (e) => {
    if (e.target instanceof Element && e.target.closest(".k-vtable-editor")) return;
    const h = ctx.hit(e);
    if (!h) return;
    setActive(h.r, h.c);
    body.focus({ preventScroll: true });
    ctx.clicks.forEach((f) => f(e, h));
    if (opts.onRow) opts.onRow(ctx.view[h.r], sizer.querySelector(`[data-i="${h.r}"]`));
  });
  body.addEventListener("keydown", (e) => {
    if (e.target !== body) return; // an open cell editor handles its own keys
    if (ctx.keys.some((f) => f(e))) return e.preventDefault();
    const n = ctx.view.length;
    if (!n || !ctx.rowH) return;
    const { r, c } = ctx.active, last = cols.length - 1, mod = e.ctrlKey || e.metaKey;
    if (e.key === "Enter" && opts.onRow && !cols[c]?.editable) { e.preventDefault(); opts.onRow(ctx.view[r], sizer.querySelector(`[data-i="${r}"]`)); return; }
    const page = Math.max(1, Math.floor(body.clientHeight / ctx.rowH) - 2);
    const to = { ArrowDown: [r + 1, c], ArrowUp: [r - 1, c], ArrowRight: [r, c + 1], ArrowLeft: [r, c - 1], PageDown: [r + page, c], PageUp: [r - page, c], Home: mod ? [0, 0] : [r, 0], End: mod ? [n - 1, last] : [r, last] }[e.key];
    if (!to) return;
    e.preventDefault();
    setActive(to[0], to[1]);
    if (ctx.active.r !== r) ctx.moved.forEach((f) => f(e));
  });

  applyWidths();
  if (opts.resize !== false) resizable(ctx);
  editable(ctx);
  // Fires on attach, container resize (zoom changes the CSS-px viewport) and root font-size change (probe height is rem-based).
  const ro = new ResizeObserver(() => layout());
  ro.observe(body);
  ro.observe(sizer);
  ro.observe(probe);
  root.destroy = () => { if (frame) { cancelAnimationFrame(frame); frame = 0; } ro.disconnect(); };
  setRows(rows);
  return root;
}
