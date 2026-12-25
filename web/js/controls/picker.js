// picker.js — combobox (one value) and combochip (many values as chips): searchable dropdowns.
import { el } from "../base/dom.js";
import { closeIfOpenOn, menu } from "./menu.js";

// ---------- Combobox (one value) and Combochip (many values, shown as chips): searchable dropdowns ----------
// combobox / combochip({ options: [{ label, value }] | string[], value, search, placeholder, onChange }) -> <div role="combobox">
// The returned element has .value (value, or array for combochip) and fires "change".
export const combobox = (o = {}) => picker("combobox", false, o);
export const combochip = (o = {}) => picker("combochip", true, o);
function picker(kind, multiple, { options = [], value = null, search = true, placeholder = "Select…", label = "", onChange, className = "" }) {
  const opts = options.map((o) => (typeof o === "object" ? o : { label: String(o), value: o }));
  let current = multiple ? [...(value || [])] : value;
  const trigger = el("div", { className: "k-select k-" + kind + " " + className, tabIndex: 0, attrs: { role: "combobox", "aria-haspopup": "listbox", "aria-expanded": "false", "aria-label": label || null } });
  const labelOf = (v) => (opts.find((o) => o.value === v) || { label: String(v) }).label;
  const paint = () => {
    const vals = multiple ? current : current == null ? [] : [current];
    if (!vals.length) return trigger.replaceChildren(el("span", { className: "k-" + kind + "-placeholder", textContent: placeholder }));
    if (!multiple) return trigger.replaceChildren(el("span", { className: "k-truncate", textContent: labelOf(current) }));
    trigger.replaceChildren(...vals.map((v) => {
      const x = el("button", { type: "button", className: "k-chip-remove", textContent: "×", ariaLabel: "Remove " + labelOf(v) });
      x.onclick = (e) => {
        e.stopPropagation();
        if (trigger.getAttribute("aria-disabled") === "true") return;
        closeIfOpenOn(trigger, false);
        set(current.filter((c) => c !== v));
        (trigger.querySelector(".k-chip-remove") || trigger).focus({ preventScroll: true });
      };
      return el("span", { className: "k-chip" }, labelOf(v), x);
    }));
  };
  const set = (v) => { current = v; paint(); trigger.dispatchEvent(new Event("change", { bubbles: true })); onChange && onChange(multiple ? [...current] : current); };
  Object.defineProperty(trigger, "value", { get: () => (multiple ? [...current] : current), set: (v) => { current = multiple ? [...(v || [])] : (v ?? null); paint(); } });
  const open = async () => {
    if (trigger.getAttribute("aria-disabled") === "true") return;
    if (closeIfOpenOn(trigger, true)) return;
    const items = opts.map((o) => ({ ...o, checked: multiple ? current.includes(o.value) : o.value === current }));
    if (multiple) {
      await menu(trigger, items, { search, listbox: "multi", keepOpen: true, onPick: (v, it) => set(it.checked ? [...current, v] : current.filter((c) => c !== v)) });
    } else {
      const v = await menu(trigger, items, { search, listbox: true });
      if (v != null) set(v);
    }
  };
  trigger.onclick = (e) => { if (!(e.target instanceof Element && e.target.closest(".k-chip-remove"))) open(); };
  trigger.onkeydown = (e) => { if (e.target === trigger && (e.key === "Enter" || e.key === " " || e.key === "ArrowDown")) { e.preventDefault(); open(); } };
  paint();
  return trigger;
}
