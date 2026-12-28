// accordion.js — pure accordion state over an array of booleans (open[n] = panel n open). No DOM.
// settle: the open states after panel n changed to `opened`. single closes the rest; collapsible=false
// keeps one open in single mode. An array, not a bitmask, so a group of any size works.
export const settle = (open, n, opened, single = false, collapsible = true) => {
  const next = open.map((o, i) => (i === n ? opened : single && opened ? false : o));
  return !collapsible && single && !next.some(Boolean) ? next.map((_, i) => i === n) : next;
};
