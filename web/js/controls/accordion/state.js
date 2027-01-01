// accordion/state.js — pure accordion state over an array of booleans (open[n] = panel n open). No DOM.
// Array, not the bitmask task 110 named: a bitmask aliases panel 32 with panel 0 in JS, an array works for any size.
// settle: the open states after panel n changed to `opened`. single closes the rest; collapsible=false
// keeps one open in single mode: closing the last open panel opens the next one (wrapping), or keeps it if it is alone.
export const settle = (open, n, opened, single = false, collapsible = true) => {
  const next = open.map((o, i) => (i === n ? opened : single && opened ? false : o));
  return !collapsible && single && !next.some(Boolean) ? next.map((_, i) => i === (open.length > 1 ? (n + 1) % open.length : n)) : next;
};
export const open = (o, n, single = false, collapsible = true) => settle(o, n, true, single, collapsible);
export const close = (o, n, single = false, collapsible = true) => settle(o, n, false, single, collapsible);
export const toggle = (o, n, single = false, collapsible = true) => settle(o, n, !o[n], single, collapsible);
// collapseAll: every panel closed, except that collapsible=false in single mode keeps the first open one (or none if none was).
export const collapseAll = (o, single = false, collapsible = true) => {
  const keep = !collapsible && single ? o.indexOf(true) : -1;
  return o.map((_, i) => i === keep);
};
