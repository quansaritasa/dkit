// rating.js — star rating.
import { el, fire, mods } from "../base/dom.js";
import { t } from "../base/text.js";

// ---------- Rating ----------
// rating({ name, max: 5, value, size: "sm" | "lg", onChange }) -> <div class="k-rating"> with .value; fires "change" with it in detail
let ratingUid = 0;
export function rating({ name = "k-rating-" + (++ratingUid), max = 5, value = 0, size = "", label = t("rating"), onChange } = {}) {
  const box = el("div", { className: mods("k-rating", size), role: "radiogroup", ariaLabel: label });
  for (let i = 1; i <= max; i++) {
    const r = el("input", { type: "radio", name, className: "k-rating-star", value: String(i), ariaLabel: t("stars", { n: i, max }), checked: i === value });
    r.onchange = (e) => { e.stopPropagation(); fire(box, "change", i); onChange && onChange(i); }; // one event, from the control, not the star
    box.append(r);
  }
  Object.defineProperty(box, "value", {
    get: () => Number((box.querySelector(":checked") || {}).value || 0),
    set: (v) => { const n = Number(v) || 0; box.querySelectorAll(".k-rating-star").forEach((r) => { r.checked = Number(r.value) === n; }); },
  });
  return box;
}
