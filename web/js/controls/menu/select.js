// select.js — native <select class="k-select"> opens a k-menu list instead of the OS popup, so the list
// sits below or above the control (flips by free space) and never covers it. The <select> stays the source of truth.
// <select class="k-select k-font-select"> is a font picker: each row draws in its <option>'s inline font-family, a long list
// gets a search box, the active row shows a panel of sample text in its font beside the menu (data-sample swaps the text),
// and a pick sets the control's own font-family to the chosen option's.
import { closeIfOpenOn, menu } from "./index.js";
import { fontPreview } from "./fontpreview.js";

const sel = (t) => t instanceof Element && t.closest("select.k-select:not([multiple]):not(:disabled)");
const coarse = () => typeof matchMedia === "function" && matchMedia("(pointer: coarse)").matches; // touch keeps the native picker

async function open(select) {
  if (closeIfOpenOn(select, true)) return;
  const font = select.matches(".k-font-select");
  const items = [...select.options].map((o) => ({ label: o.textContent, value: o.value, disabled: o.disabled, checked: o.selected, font: font ? o.style.fontFamily || null : null }));
  const preview = font ? fontPreview(select) : null;
  const v = await menu(select, items, { listbox: true, search: font && items.length > 8, minWidth: select.getBoundingClientRect().width, onActive: preview?.show });
  preview?.close();
  if (v == null || v === select.value) return;
  select.value = v;
  if (font) select.style.fontFamily = select.selectedOptions[0]?.style.fontFamily || "";
  select.dispatchEvent(new Event("input", { bubbles: true }));
  select.dispatchEvent(new Event("change", { bubbles: true }));
}

if (typeof document !== "undefined") {
  document.addEventListener("mousedown", (e) => {
    const s = e.button === 0 && !coarse() && sel(e.target);
    if (!s) return;
    e.preventDefault(); // blocks the native popup
    s.focus({ preventScroll: true });
  }, true);
  // Open on click, not mousedown: a popover="auto" menu shown on mousedown is light-dismissed by the same gesture's pointerup.
  // A press while open: light dismiss closes it, then closeIfOpenOn (pressedOn) keeps this click from reopening it.
  document.addEventListener("click", (e) => {
    const s = e.button === 0 && !coarse() && sel(e.target);
    if (s) open(s);
  }, true);

  document.addEventListener("keydown", (e) => {
    const s = !coarse() && sel(e.target);
    if (!s || e.altKey || e.ctrlKey || e.metaKey) return;
    if (e.key === "ArrowDown" || e.key === "ArrowUp" || e.key === "Enter" || e.key === " ") { e.preventDefault(); open(s); }
  }, true);
}
