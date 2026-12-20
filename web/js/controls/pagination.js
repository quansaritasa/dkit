// pagination.js — page buttons.
import { btn, el } from "../base/dom.js";

// ---------- Pagination ----------
// pagination({ pages, page, onChange }) -> <nav>. Shows first, last, current ±1 and gaps.
export function pagination({ pages = 0, page = 1, onChange } = {}) {
  const total = Math.max(0, Math.floor(pages || 0));
  let cur = total ? Math.max(1, Math.min(Math.floor(page || 1), total)) : 1;
  const nav = el("nav", { className: "k-pagination", ariaLabel: "Pagination" });
  const draw = () => {
    const want = new Set([1, total, cur - 1, cur, cur + 1].filter((p) => p >= 1 && p <= total));
    const list = [...want].sort((a, b) => a - b);
    const kids = [btn("sm", "chevronLeft", null, { ariaLabel: "Previous", disabled: !total || cur <= 1, onclick: () => go(cur - 1) })];
    list.forEach((p, i) => {
      if (i && p - list[i - 1] > 1) kids.push(el("span", { className: "k-faint", textContent: "…", style: "align-self:center" }));
      const b = btn("sm", null, String(p), { onclick: () => go(p) });
      if (p === cur) b.setAttribute("aria-current", "page");
      kids.push(b);
    });
    kids.push(btn("sm", "chevronRight", null, { ariaLabel: "Next", disabled: !total || cur >= total, onclick: () => go(cur + 1) }));
    nav.replaceChildren(...kids);
  };
  const go = (p) => {
    cur = Math.max(1, Math.min(p, total));
    draw();
    const curBtn = nav.querySelector('[aria-current="page"]');
    if (curBtn) curBtn.focus({ preventScroll: true });
    nav.dispatchEvent(new CustomEvent("change", { bubbles: true, detail: cur }));
    onChange && onChange(cur);
  };
  draw();
  return nav;
}
