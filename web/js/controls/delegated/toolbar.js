// toolbar.js — arrow-key focus for .k-toolbar (WAI-ARIA toolbar pattern, without a roving tabindex: Tab still visits each control).
// Left/Right move to the previous/next enabled, visible control and wrap; Home/End jump to the ends.
// Text fields, selects and ranges keep their own arrow keys.
const OWN_KEYS = "input:not([type=checkbox], [type=radio], [type=button]), textarea, select, [contenteditable=''], [contenteditable=true]";
const ITEMS = "button, a[href], input, select, textarea, [tabindex]:not([tabindex='-1'])";

function items(bar) {
  return [...bar.querySelectorAll(ITEMS)].filter((n) =>
    n.closest(".k-toolbar") === bar && !n.disabled && n.getAttribute("aria-disabled") !== "true" &&
    !n.closest("[hidden]") && n.getClientRects().length > 0);
}

export function toolbarKey(e) {
  if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(e.key) || e.altKey || e.ctrlKey || e.metaKey) return;
  const t = e.target instanceof Element ? e.target : null;
  const bar = t?.closest(".k-toolbar");
  if (!bar || t.matches(OWN_KEYS)) return;
  const list = items(bar), at = list.indexOf(t.closest(ITEMS));
  if (at < 0 || !list.length) return;
  e.preventDefault();
  const n = list.length;
  const next = e.key === "Home" ? 0 : e.key === "End" ? n - 1 : (at + (e.key === "ArrowRight" ? 1 : -1) + n) % n;
  list[next].focus();
  list[next].scrollIntoView?.({ block: "nearest", inline: "nearest" });
}
