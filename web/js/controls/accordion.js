// accordion.js — pure accordion state over a bitmask (bit n set = panel n open, panels 0..30). No DOM.
// single: true keeps at most one panel open (opening one closes the rest).
const bit = (n) => 1 << n;
export const isOpen = (mask, n) => (mask & bit(n)) !== 0;
export const open = (mask, n, single = false) => (single ? bit(n) : mask | bit(n));
export const close = (mask, n) => mask & ~bit(n);
export const toggle = (mask, n, single = false) => (isOpen(mask, n) ? close(mask, n) : open(mask, n, single));
export const collapseAll = () => 0;
export const count = (mask) => { let c = 0; for (let m = mask >>> 0; m; m &= m - 1) c++; return c; };
// settle: the mask after panel n changed to `opened`. single closes the rest; collapsible=false keeps one open.
export const settle = (mask, n, opened, single = false, collapsible = true) => {
  if (opened) return open(mask, n, single);
  const next = close(mask, n);
  return !collapsible && single && next === 0 ? bit(n) : next;
};
