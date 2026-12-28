// meter.js — kit.meter(target, opts): set a .k-meter's bar and switch its fill to success / warn / danger from thresholds.
// opts (each falls back to the element's data-k-* attribute): value, min (0), max (100), warn, danger, low, high, optimum.
// warn/danger: explicit cut-offs; danger above warn means "higher is worse", danger below warn means "lower is worse".
// low/high/optimum: the HTML <meter> model; optimum at or under low means low is good, at or over high means high is good.
// With no thresholds the intent class is left alone. Re-run after a change: kit.meter(el, { value }).
const num = (v) => (v === undefined || v === null || v === "" || isNaN(Number(v)) ? undefined : Number(v));

function meterLevel(v, t = {}) {
  const { warn, danger, low, high, optimum } = t;
  if (warn !== undefined || danger !== undefined) {
    const w = warn ?? danger, d = danger ?? warn;
    if (d >= w) return v >= d ? "danger" : v >= w ? "warn" : "success";
    return v <= d ? "danger" : v <= w ? "warn" : "success";
  }
  if (low === undefined && high === undefined) return null;
  const lo = low ?? high, hi = high ?? low, opt = optimum ?? (lo + hi) / 2;
  if (opt <= lo) return v <= lo ? "success" : v <= hi ? "warn" : "danger";
  if (opt >= hi) return v >= hi ? "success" : v >= lo ? "warn" : "danger";
  return v >= lo && v <= hi ? "success" : "warn";
}

export function meter(target, opts = {}) {
  const el = typeof target === "string" ? document.querySelector(target) : target;
  if (!el) throw new Error("meter: target not found");
  const get = (k) => num(opts[k] ?? el.getAttribute("data-k-" + k));
  const min = get("min") ?? 0, max = get("max") ?? 100;
  const raw = get("value");
  if (raw !== undefined) {
    const span = max - min || 1;
    el.style.setProperty("--k-pct", Math.min(100, Math.max(0, ((raw - min) / span) * 100)) + "%");
    el.setAttribute("data-k-value", raw);
  }
  const v = raw ?? 0;
  const level = meterLevel(v, { warn: get("warn"), danger: get("danger"), low: get("low"), high: get("high"), optimum: get("optimum") });
  if (level) {
    el.classList.remove("k-meter-success", "k-meter-warn", "k-meter-danger");
    el.classList.add("k-meter-" + level);
  }
  return level;
}
