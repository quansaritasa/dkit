// pagination.js — page buttons.
import { btn, el, fire } from "../base/dom.js";
import { t } from "../base/text.js";

// ---------- Pagination ----------
// pagination({ pages, page, onChange }) -> <nav> with .value, the page; fires "change". Shows first, last, current ±1 and gaps.
export function pagination({ pages = 0, page = 1, onChange } = {}) {
  const total = Math.max(0, Math.floor(pages || 0));
  const clamp = (p) => (total ? Math.max(1, Math.min(Math.floor(p || 1), total)) : 1);
  let cur = clamp(page);
  const nav = el("nav", { className: "k-pagination", ariaLabel: t("pages") });
  const draw = () => {
    const want = new Set([1, total, cur - 1, cur, cur + 1].filter((p) => p >= 1 && p <= total));
    const list = [...want].sort((a, b) => a - b);
    const kids = [btn("sm", "chevronLeft", null, { ariaLabel: t("previous"), disabled: !total || cur <= 1, onclick: () => go(cur - 1) })];
    list.forEach((p, i) => {
      if (i && p - list[i - 1] > 1) kids.push(el("span", { className: "k-faint", textContent: "…", style: "align-self:center" }));
      const b = btn("sm", null, String(p), { onclick: () => go(p) });
      if (p === cur) b.setAttribute("aria-current", "page");
      kids.push(b);
    });
    kids.push(btn("sm", "chevronRight", null, { ariaLabel: t("next"), disabled: !total || cur >= total, onclick: () => go(cur + 1) }));
    nav.replaceChildren(...kids);
  };
  const go = (p) => {
    cur = Math.max(1, Math.min(p, total));
    draw();
    const curBtn = nav.querySelector('[aria-current="page"]');
    if (curBtn) curBtn.focus({ preventScroll: true });
    fire(nav, "change", cur);
    onChange && onChange(cur);
  };
  Object.defineProperty(nav, "value", { get: () => cur, set: (p) => { cur = clamp(p); draw(); } });
  draw();
  return nav;
}
