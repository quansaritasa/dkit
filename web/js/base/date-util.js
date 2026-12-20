// date-util.js — ISO "YYYY-MM-DD" helpers shared by calendar, datepicker and daterange.
export const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
// parse("2026-02-31") -> null: a day that would roll over into the next month is not a date
export const parse = (s) => {
  const m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(s || "");
  const d = m && new Date(+m[1], m[2] - 1, +m[3]);
  return d && iso(d) === s ? d : null;
};
export const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
export const addMonths = (d, n) => {
  const last = new Date(d.getFullYear(), d.getMonth() + n + 1, 0).getDate();
  return new Date(d.getFullYear(), d.getMonth() + n, Math.min(d.getDate(), last));
};

// blocker({ min, max, disabled }) -> (iso) => true when that day can't be picked.
// disabled: ISO day | [from, to] (both ends included; null = open-ended) | (iso) => bool | an array of those.
export function blocker({ min = "", max = "", disabled = [] } = {}) {
  const rules = [].concat(disabled || []);
  const hit = (r, s) => (typeof r === "function" ? r(s) : Array.isArray(r) ? (!r[0] || s >= r[0]) && (!r[1] || s <= r[1]) : s === r);
  return (s) => !!((min && s < min) || (max && s > max) || rules.some((r) => hit(r, s)));
}

// allOff(off, "YYYY" | "YYYY-MM") -> true when every day of that year / month is blocked.
export function allOff(off, key) {
  const y = +key.slice(0, 4), m0 = key.length > 4 ? +key.slice(5) - 1 : 0, m1 = key.length > 4 ? m0 : 11;
  for (let m = m0; m <= m1; m++) for (let d = 1, n = new Date(y, m + 1, 0).getDate(); d <= n; d++) if (!off(iso(new Date(y, m, d)))) return false;
  return true;
}

// reach(off, from) -> [first, last]: the furthest days a range can stretch from `from` without crossing a blocked day.
export function reach(off, from) {
  if (!parse(from)) return ["", ""];
  const edge = (step) => { let d = parse(from), n = 0; while (n++ < 3660 && !off(iso(addDays(d, step)))) d = addDays(d, step); return iso(d); };
  return [edge(-1), edge(1)];
}
