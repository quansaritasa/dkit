// calendar.js — month grid with day, month and year views. Values are ISO "YYYY-MM-DD" (see datepicker.js for the popover controls).
import { addDays, addMonths, allOff, blocker, iso, parse, reach } from "../../base/date-util.js";
import { btn, el, fire, iconBtn } from "../../base/dom.js";
import { t } from "../../base/text.js";

// calendar({ value, range, min, max, disabled, firstDay, locale, onChange }) -> <div class="k-calendar">
// firstDay: 0 = Sunday … 1 = Monday (default). The element has .value and fires "change" with it in detail.
// range: pick a start then an end. .value is [from, to] | null (to is null after the first click); "change" fires on the second click.
// disabled: ISO day | [from, to] (null = open-ended) | (iso) => bool | an array of those. A range can't stretch across a disabled day.
// The calendar-icon button jumps to the current month (it doesn't select today).
// Views: days → click the title → months → click the year → 12 years. The arrows step a month / a year / 12 years.
// Keys on a day: arrows ±1 day / ±1 week, PageUp / PageDown ±1 month, Home / End week edges, Enter / Space selects.
// Keys on a month / year cell: arrows ±1 / ±3, PageUp / PageDown ±1 year / ±12 years.
export function calendar({ value = null, range = false, min = "", max = "", disabled = [], firstDay = 1, locale, onChange, className = "" } = {}) {
  const off = blocker({ min, max, disabled });
  const clean = (v) => [].concat(v || []).filter(parse).sort().slice(0, range ? 2 : 1);
  let pts = clean(value), cur = parse(pts[0]) || new Date(), view = "days", hov = null, lim = null;
  const sync = () => { lim = range && pts.length === 1 ? reach(off, pts[0]) : null; };
  const dis = (s) => off(s) || !!(lim && (s < lim[0] || s > lim[1]));
  const fmt = (o, d) => new Intl.DateTimeFormat(locale, o).format(d);
  const title = el("button", { type: "button", className: "k-calendar-title", attrs: { "aria-live": "polite" }, onclick: () => { if (view !== "years") { view = view === "days" ? "months" : "years"; paint(true); } } });
  const step = () => ({ days: 1, months: 12, years: 144 }[view]);
  const nav = (n, label, text) => btn("flat square sm", null, text, { ariaLabel: label, onclick: () => go(addMonths(cur, n * step())) });
  const days = el("div", { className: "k-calendar-days", role: "grid" });
  const cells = el("div", { className: "k-calendar-cells", role: "grid", hidden: true });
  const head = Array.from({ length: 7 }, (_, i) => el("span", { className: "k-calendar-wd", textContent: fmt({ weekday: "short" }, new Date(2023, 0, 1 + ((firstDay + i) % 7))), attrs: { "aria-hidden": "true" } }));
  const grid = el("div", { className: "k-calendar-grid" }, ...head, days);
  const root = el("div", { className: "k-calendar " + className },
    el("div", { className: "k-calendar-head" }, el("span"), el("div", { className: "k-calendar-nav" }, nav(-1, t("previous"), "‹"), title, nav(1, t("next"), "›")),
      iconBtn("flat sm", "today", t("today"), { onclick: () => { view = "days"; go(new Date(), true); } })), grid, cells);

  // rows(buttons, n) -> role=row wrappers of n cells (display: contents, so the CSS grid ignores them)
  const rows = (btns, n) => Array.from({ length: btns.length / n }, (_, r) => el("div", { className: "k-calendar-row", role: "row" }, btns.slice(r * n, r * n + n)));
  const cell = (text, on, current, blocked, label, key, i) => el("button", {
    type: "button", className: "k-calendar-day", role: "gridcell", textContent: text, tabIndex: on ? 0 : -1,
    attrs: { "aria-selected": current ? "true" : "false", "aria-disabled": blocked ? "true" : null, "aria-label": label, [key]: i },
  });
  const paintCells = (focus) => {
    const y = cur.getFullYear(), now = new Date();
    const base = view === "months" ? y : y - (((y % 12) + 12) % 12);
    title.textContent = view === "months" ? String(y) : `${base} – ${base + 11}`;
    title.disabled = view === "years";
    cells.replaceChildren(...rows(Array.from({ length: 12 }, (_, i) => {
      const months = view === "months", yr = months ? y : base + i;
      const key = months ? `${yr}-${String(i + 1).padStart(2, "0")}` : String(yr);
      const on = months ? i === cur.getMonth() : yr === y;
      const text = months ? fmt({ month: "short" }, new Date(y, i, 1)) : String(yr);
      const b = cell(text, on, on, allOff(off, key), text, "data-pick", months ? i : yr);
      if (months ? yr === now.getFullYear() && i === now.getMonth() : yr === now.getFullYear()) b.setAttribute("aria-current", "date");
      return b;
    }), 3));
    if (focus) cells.querySelector('[tabindex="0"]').focus();
  };
  // mark: selection and range highlight on the existing day buttons, no rebuild (safe to run on hover)
  const mark = () => {
    const [lo, hi] = pts.length === 2 ? pts : pts.length === 1 && hov ? [pts[0], hov].sort() : ["", ""];
    for (const b of days.querySelectorAll("button")) {
      const s = b.dataset.date, sel = pts.includes(s);
      b.setAttribute("aria-selected", sel ? "true" : "false");
      b.toggleAttribute("data-in", !sel && s >= lo && s <= hi);
    }
  };
  const paint = (focus) => {
    grid.hidden = view !== "days";
    cells.hidden = view === "days";
    if (view !== "days") return paintCells(focus);
    const first = new Date(cur.getFullYear(), cur.getMonth(), 1);
    const start = addDays(first, -((first.getDay() - firstDay + 7) % 7));
    const today = new Date().toDateString(), c = iso(cur);
    title.disabled = false;
    title.textContent = fmt({ month: "long", year: "numeric" }, cur);
    days.replaceChildren(...rows(Array.from({ length: 42 }, (_, i) => {
      const d = addDays(start, i), s = iso(d);
      const b = cell(d.getDate(), s === c, false, dis(s), fmt({ dateStyle: "full" }, d), "data-date", s);
      if (d.toDateString() === today) b.setAttribute("aria-current", "date");
      if (d.getMonth() !== cur.getMonth()) b.setAttribute("data-out", "");
      return b;
    }), 7));
    mark();
    if (focus) days.querySelector('[tabindex="0"]').focus();
  };
  const go = (d, focus) => { cur = d; paint(focus); };
  const pick = (s) => {
    const done = !range || pts.length === 1;
    pts = range && pts.length === 1 ? [pts[0], s].sort() : [s];
    hov = null; sync(); cur = parse(s); paint(true);
    if (done) { fire(root, "change", root.value); onChange && onChange(root.value); }
  };
  const blocked = (b) => b.getAttribute("aria-disabled") === "true";
  const hover = (e) => {
    const b = e.target.closest && e.target.closest("[data-date]");
    const s = b && range && pts.length === 1 && !blocked(b) ? b.dataset.date : null;
    if (s !== hov) { hov = s; mark(); }
  };
  days.onmouseover = hover;
  days.onfocusin = hover;
  days.onmouseleave = () => { if (hov) { hov = null; mark(); } };
  days.onclick = (e) => { const b = e.target.closest("[data-date]"); if (b && !blocked(b)) pick(b.dataset.date); };
  cells.onclick = (e) => {
    const b = e.target.closest("[data-pick]");
    if (!b || blocked(b)) return;
    const n = +b.dataset.pick;
    cur = view === "months" ? new Date(cur.getFullYear(), n, 1) : new Date(n, cur.getMonth(), 1);
    view = view === "months" ? "days" : "months";
    paint(true);
  };
  days.onkeydown = (e) => {
    const wd = (cur.getDay() - firstDay + 7) % 7;
    const to = { ArrowLeft: addDays(cur, -1), ArrowRight: addDays(cur, 1), ArrowUp: addDays(cur, -7), ArrowDown: addDays(cur, 7), PageUp: addMonths(cur, -1), PageDown: addMonths(cur, 1), Home: addDays(cur, -wd), End: addDays(cur, 6 - wd) }[e.key];
    if (!to) return;
    e.preventDefault();
    go(to, true);
  };
  cells.onkeydown = (e) => {
    const all = [...cells.querySelectorAll("button")], i = all.indexOf(document.activeElement);
    const d = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -3, ArrowDown: 3 }[e.key];
    if (d && i >= 0) {
      e.preventDefault();
      const next = all[i + d] || all[i];
      all.forEach((b) => { b.tabIndex = b === next ? 0 : -1; });
      next.focus();
      return;
    }
    const big = { PageUp: -1, PageDown: 1 }[e.key];
    if (big) { e.preventDefault(); go(addMonths(cur, big * (view === "months" ? 12 : 144)), true); }
  };
  Object.defineProperty(root, "value", {
    get: () => (range ? (pts.length ? [pts[0], pts[1] || null] : null) : pts[0] || null),
    set: (v) => { pts = clean(v); sync(); if (pts[0]) cur = parse(pts[0]); view = "days"; paint(); },
  });
  sync();
  paint();
  return root;
}
