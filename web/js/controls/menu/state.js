// state.js — pure menu state: no DOM. rows are menu items ({ sep }, { title }, { label, disabled }); an index is a position in rows, -1 is none.
// A row is selectable when it is not a separator, title or disabled.
export const selectable = (it) => !!it && !it.sep && !it.title && !it.disabled;
const idxs = (rows) => rows.map((it, i) => (selectable(it) ? i : -1)).filter((i) => i >= 0);

// moveNext / movePrev wrap around; from -1 they land on the first / last selectable row.
export function moveNext(rows, cur) {
  const xs = idxs(rows);
  if (!xs.length) return -1;
  return xs.find((i) => i > cur) ?? xs[0];
}
export function movePrev(rows, cur) {
  const xs = idxs(rows);
  if (!xs.length) return -1;
  return [...xs].reverse().find((i) => i < cur && cur >= 0) ?? xs[xs.length - 1];
}
// selectHighlighted: the row index to activate for the highlighted index cur, or -1 when nothing selectable is highlighted.
export const selectHighlighted = (rows, cur) => (selectable(rows[cur]) ? cur : -1);
export const first = (rows) => idxs(rows)[0] ?? -1;
export const last = (rows) => idxs(rows).pop() ?? -1;

// typeahead: next selectable row after cur whose label starts with ch (case-insensitive), wrapping; -1 when none.
export function typeahead(rows, cur, ch) {
  const xs = idxs(rows);
  if (!xs.length) return -1;
  const c = String(ch).toLowerCase();
  const at = xs.indexOf(cur);
  for (let k = 1; k <= xs.length; k++) {
    const i = xs[(at + k + xs.length) % xs.length];
    if (String(rows[i].label ?? "").trim().toLowerCase().startsWith(c)) return i;
  }
  return -1;
}
