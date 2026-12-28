// odometer.js — kit.odometer(target, opts): a rolling number. Each digit column is a strip of 0-9,0-9 that
// springs to its new digit (Web Animations API); the roll runs up when the value rises, down when it falls.
// Under prefers-reduced-motion the strip snaps. The resting cell is the CSS variable --k-odo-i on the strip,
// so a finished, cancelled or skipped animation always leaves the right digit showing.
const MAX = 20, STAGGER = 30; // columns (value is capped at Number.MAX_SAFE_INTEGER, padStart zero-fills), ms between neighbouring columns
const OVER = 0.12;            // spring overshoot, in digit cells

const calm = () => !Element.prototype.animate || !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
const cell = (i) => `translateY(calc(var(--k-odo-h) * ${-i}))`;

function column() {
  const col = document.createElement("span"), strip = document.createElement("span");
  col.className = "k-odo-col"; strip.className = "k-odo-strip";
  col.setAttribute("aria-hidden", "true");
  for (let i = 0; i < 20; i++) { const d = document.createElement("span"); d.textContent = i % 10; strip.append(d); }
  col.append(strip);
  return col;
}

// The cell a strip shows right now, mid-roll or at rest (fractional while moving); null when unmeasurable.
function shown(col) {
  const strip = col.firstChild, h = strip.firstChild.getBoundingClientRect().height;
  return h ? -new DOMMatrixReadOnly(getComputedStyle(strip).transform).m42 / h : null;
}

// Roll from cell a to cell b: overshoot b, then settle back.
const spring = (a, b) => [a, b + Math.sign(b - a) * OVER, b - Math.sign(b - a) * OVER / 3, b]
  .map((i, n) => ({ transform: cell(i), offset: [0, 0.55, 0.78, 1][n] }));

export function odometer(target, opts = {}) {
  const host = typeof target === "string" ? document.querySelector(target) : target;
  if (!host) throw new Error("odometer: target not found");
  const ms = opts.ms ?? 520;
  const el = document.createElement("span");
  el.className = "k-odo"; el.setAttribute("role", "img");
  host.append(el);
  const int = (v) => Math.min(Number.MAX_SAFE_INTEGER, Math.max(0, Math.round(Number(v)) || 0));
  const first = int(opts.value);
  let cols = [], digits = [], value = 0, anims = [];

  const clamp = (v) => Math.min(10 ** cols.length - 1, int(v));
  const text = (v) => String(v).padStart(cols.length, "0");
  // Put every column at rest on v, no roll.
  function draw(v) {
    value = clamp(v);
    digits = [...text(value)].map(Number);
    cols.forEach((c, i) => c.firstChild.style.setProperty("--k-odo-i", digits[i]));
    el.setAttribute("aria-label", String(value));
  }
  function setColumns(n) {
    anims.forEach((a) => a.cancel()); anims = [];
    cols = Array.from({ length: Math.min(MAX, Math.max(1, Math.round(n) || 1)) }, column);
    el.replaceChildren(...cols);
    draw(value);
    return api;
  }
  function set(next) {
    const prev = digits, was = value;
    // a roll still running: start the next one where each strip visibly is, not at its old target
    const live = anims.length ? cols.map(shown) : [];
    anims.forEach((a) => a.cancel()); anims = [];
    draw(next);
    if (value === was) return api;
    const up = value > was;
    el.dataset.trend = up ? "up" : "down";
    if (calm()) return api;
    cols.forEach((c, i) => {
      const from = live[i] ?? prev[i], to = digits[i];
      // cells k and k+10 show the same digit. up: start in the first 0-9 and climb (wrapping into the second);
      // down: start in the second 0-9 and fall.
      const a = (((from % 10) + 10) % 10) + (up ? 0 : 10), b = up ? (to >= a ? to : to + 10) : (to + 10 <= a ? to + 10 : to);
      if (Math.abs(a - b) < 0.01) return;
      // fill backwards: hold the start cell through the stagger delay instead of flashing the new digit
      anims.push(c.firstChild.animate(spring(a, b), { duration: ms, delay: (cols.length - 1 - i) * STAGGER, easing: "ease-out", fill: "backwards" }));
    });
    return api;
  }

  const api = {
    el,
    get current() { return value; },
    set,
    setColumns,
    destroy() { anims.forEach((a) => a.cancel()); el.remove(); },
  };
  value = first;
  setColumns(opts.columns || String(first).length);
  return api;
}
