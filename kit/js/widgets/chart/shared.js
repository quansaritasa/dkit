// shared.js — chart constants, SVG helper, tick and path math.

export const NS = "http://www.w3.org/2000/svg";
export const SLOTS = 8;
export const PAD = { top: 10, right: 12, bottom: 24, left: 8 };
export const color = (slot) => `var(--k-chart-${((((Number(slot) || 0) % SLOTS) + SLOTS) % SLOTS) + 1})`;

export const svg = (tag, attrs = {}, ...kids) => {
  const n = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) if (v != null) n.setAttribute(k, v);
  for (const k of kids) if (k) n.append(k);
  return n;
};

// nice ticks: 0, 25, 50 … covering [lo, hi]
export function ticks(lo, hi, count = 5) {
  if (!Number.isFinite(lo) || !Number.isFinite(hi)) return [0, 1];
  if (lo > hi) [lo, hi] = [hi, lo];
  if (lo === hi) { const pad = Math.abs(lo) * 0.1 || 1; hi = lo + pad; }
  const span = hi - lo;
  if (!Number.isFinite(span) || span <= 0) return [lo, hi];
  const raw = span / count, mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => span / s <= count) || 10 * mag;
  if (!Number.isFinite(step) || step <= 0) return [lo, hi];
  const start = Math.floor(lo / step) * step, out = [];
  for (let i = 0; i < 64; i++) {
    const v = start + i * step;
    out.push(+v.toFixed(10));
    if (v >= hi - step * 1e-9) break;
  }
  if (out[out.length - 1] < hi) out.push(+(out[out.length - 1] + step).toFixed(10));
  return out;
}

export const compact = new Intl.NumberFormat(undefined, { notation: "compact", maximumFractionDigits: 1 });
export const full = new Intl.NumberFormat();

// rounded-end bar path: only the end away from the baseline is rounded
export function barPath(x, y, w, h, r, dir) {
  r = Math.max(0, Math.min(r, w / 2, Math.abs(h) / 2));
  if (dir === "up") return `M${x},${y + h}V${y + r}Q${x},${y} ${x + r},${y}H${x + w - r}Q${x + w},${y} ${x + w},${y + r}V${y + h}Z`;
  if (dir === "down") return `M${x},${y}V${y + h - r}Q${x},${y + h} ${x + r},${y + h}H${x + w - r}Q${x + w},${y + h} ${x + w},${y + h - r}V${y}Z`;
  if (dir === "left") return `M${x + w},${y}H${x + r}Q${x},${y} ${x},${y + r}V${y + h - r}Q${x},${y + h} ${x + r},${y + h}H${x + w}Z`;
  return `M${x},${y}H${x + w - r}Q${x + w},${y} ${x + w},${y + r}V${y + h - r}Q${x + w},${y + h} ${x + w - r},${y + h}H${x}Z`; // right
}
export const plainRect = (x, y, w, h) => `M${x},${y}h${w}v${h}h${-w}Z`;

export function arc(cx, cy, r0, r1, a0, a1) {
  const p = (r, a) => [cx + r * Math.sin(a), cy - r * Math.cos(a)];
  const large = a1 - a0 > Math.PI ? 1 : 0;
  const [x0, y0] = p(r1, a0), [x1, y1] = p(r1, a1);
  if (r0 <= 0) return `M${cx},${cy}L${x0},${y0}A${r1},${r1} 0 ${large} 1 ${x1},${y1}Z`;
  const [x2, y2] = p(r0, a1), [x3, y3] = p(r0, a0);
  return `M${x0},${y0}A${r1},${r1} 0 ${large} 1 ${x1},${y1}L${x2},${y2}A${r0},${r0} 0 ${large} 0 ${x3},${y3}Z`;
}
