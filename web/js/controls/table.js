// table.js — table builder with sortable headers.
import { el, fire, mods } from "../base/dom.js";

// ---------- Table builder ----------
// table(columns, rows, { variants: "striped hover compact sticky", sortable: true, onRow(row, tr) })
// columns: [{ key, label, num: bool, format(value, row) -> string | Node }]
export function table(columns, rows, opts = {}) {
  const head = el("tr", {}, ...columns.map((c) => el("th", { className: c.num ? "k-num" : "", textContent: c.label, attrs: opts.sortable ? { "aria-sort": "none", tabindex: "0" } : null })));
  const body = el("tbody", {}, ...rows.map((r) => {
    const tr = el("tr", {}, ...columns.map((c) => {
      const v = r[c.key];
      const out = c.format ? c.format(v, r) : v;
      const td = el("td", { className: c.num ? "k-num" : "" }, out instanceof Node ? out : String(out ?? ""));
      if (typeof v === "number") td.dataset.sortValue = v;
      return td;
    }));
    if (opts.onRow) {
      tr.style.cursor = "pointer";
      tr.tabIndex = 0;
      tr.onclick = (e) => { if (!(e.target instanceof Element && e.target.closest("a, button, input, select, textarea, label, [contenteditable], [role='button'], [role='combobox']"))) opts.onRow(r, tr); };
      tr.onkeydown = (e) => { if (e.target === tr && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); opts.onRow(r, tr); } };
    }
    return tr;
  }));
  return el("div", { className: "k-table-wrap" }, el("table", { className: mods("k-table", opts.variants || "hover") }, el("thead", {}, head), body));
}

const sortCollator = new Intl.Collator(undefined, { numeric: true });
export function sortBy(th) {
  const tableEl = th.closest("table"), tbody = tableEl && tableEl.tBodies[0];
  if (!tbody) return;
  const col = [...th.parentNode.children].indexOf(th);
  const cur = th.getAttribute("aria-sort");
  const dir = cur === "descending" ? "ascending" : cur === "ascending" ? "none" : "descending"; // DESC, then ASC, then unsorted
  th.parentNode.querySelectorAll("th[aria-sort]").forEach((x) => x.setAttribute("aria-sort", "none"));
  th.setAttribute("aria-sort", dir);
  [...tbody.rows].forEach((tr, i) => { tr.dataset.i ??= i; });
  const val = (tr) => { const td = tr.children[col]; if (!td) return ""; const raw = td.dataset.sortValue ?? td.textContent.trim(); const n = Number(raw); return raw !== "" && Number.isFinite(n) ? n : raw; };
  const cmp = (x, y) => (typeof x === "number" && typeof y === "number" ? x - y : sortCollator.compare(String(x), String(y)));
  const rows = [...tbody.rows].sort((a, b) => (dir === "none" ? a.dataset.i - b.dataset.i : cmp(val(a), val(b)) * (dir === "ascending" ? 1 : -1)));
  tbody.append(...rows);
  fire(tableEl, "sort", { column: col, direction: dir });
}
