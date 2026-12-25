// select.js — native <select class="k-select"> opens a k-menu list instead of the OS popup, so the list
// sits below or above the control (flips by free space) and never covers it. The <select> stays the source of truth.
import { closeIfOpenOn, menu } from "./index.js";

const sel = (t) => t instanceof Element && t.closest("select.k-select:not([multiple]):not(:disabled)");
const coarse = () => typeof matchMedia === "function" && matchMedia("(pointer: coarse)").matches; // touch keeps the native picker

async function open(select) {
  if (closeIfOpenOn(select, true)) return;
  const items = [...select.options].map((o) => ({ label: o.textContent, value: o.value, disabled: o.disabled, checked: o.selected }));
  const v = await menu(select, items, { listbox: true, minWidth: select.getBoundingClientRect().width });
  if (v == null || v === select.value) return;
  select.value = v;
  select.dispatchEvent(new Event("input", { bubbles: true }));
  select.dispatchEvent(new Event("change", { bubbles: true }));
}

if (typeof document !== "undefined") {
  document.addEventListener("mousedown", (e) => {
    const s = e.button === 0 && !coarse() && sel(e.target);
    if (!s) return;
    e.preventDefault(); // blocks the native popup
    s.focus({ preventScroll: true });
    open(s);
  }, true);

  document.addEventListener("keydown", (e) => {
    const s = !coarse() && sel(e.target);
    if (!s || e.altKey || e.ctrlKey || e.metaKey) return;
    if (e.key === "ArrowDown" || e.key === "ArrowUp" || e.key === "Enter" || e.key === " ") { e.preventDefault(); open(s); }
  }, true);
}
