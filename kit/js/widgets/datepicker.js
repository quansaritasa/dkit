// datepicker.js — select-style triggers that open a calendar in a popover: datepicker (one day) and daterange (from + to).
import { parse } from "../base/date-util.js";
import { el } from "../base/dom.js";
import { popover } from "../controls/popover.js";
import { calendar } from "./calendar.js";

// datepicker({ value, min, max, disabled, firstDay, locale, placeholder, onChange }) -> <div class="k-select k-datepicker">
// Same contract as combobox: .value is an ISO string | null, "change" fires on pick. `disabled` is documented on calendar().
export const datepicker = (o = {}) => field(false, o);

// daterange({ value: [from, to], … }) -> <div class="k-select k-datepicker k-daterange">
// .value is [from, to] | null; "change" fires once both ends are picked, and the popover closes. Picked ends are sorted.
export const daterange = (o = {}) => field(true, o);

function field(range, { value = null, placeholder = range ? "Pick a range…" : "Pick a date…", label = "", locale, className = "", onChange, ...cal } = {}) {
  const fmt = (s) => new Intl.DateTimeFormat(locale, { dateStyle: "medium" }).format(parse(s));
  const clean = (v) => (range ? (Array.isArray(v) && v.length === 2 && v.every(parse) ? [...v].sort() : null) : parse(v) ? v : null);
  let current = clean(value);
  const trigger = el("div", { className: "k-select k-datepicker " + (range ? "k-daterange " : "") + className, tabIndex: 0, attrs: { role: "combobox", "aria-haspopup": "dialog", "aria-expanded": "false", "aria-label": label || null } });
  const paint = () => trigger.replaceChildren(current
    ? el("span", { className: "k-truncate", textContent: range ? current.map(fmt).join(" – ") : fmt(current) })
    : el("span", { className: "k-datepicker-placeholder", textContent: placeholder }));
  Object.defineProperty(trigger, "value", { get: () => (range && current ? [...current] : current), set: (v) => { current = clean(v); paint(); } });
  let close = null;
  const open = () => {
    if (trigger.getAttribute("aria-disabled") === "true") return;
    if (close) return close();
    const c = calendar({ ...cal, range, locale, value: current, onChange: (v) => {
      current = clean(v); paint();
      trigger.dispatchEvent(new Event("change", { bubbles: true }));
      onChange && onChange(current);
      close();
      trigger.focus();
    } });
    close = popover(trigger, c, { onClose: () => {
      close = null;
      trigger.setAttribute("aria-expanded", "false");
      if (!document.activeElement || document.activeElement === document.body) trigger.focus(); // Esc removes the focused day: keep keyboard users in place
    } });
    trigger.setAttribute("aria-expanded", "true");
    c.querySelector('[tabindex="0"]').focus();
  };
  trigger.onclick = open;
  trigger.onkeydown = (e) => { if (e.target === trigger && (e.key === "Enter" || e.key === " " || e.key === "ArrowDown")) { e.preventDefault(); open(); } };
  paint();
  return trigger;
}
