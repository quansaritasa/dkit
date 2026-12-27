// slider.js — pure slider maths: no DOM. Used by the range fill in delegated.js.
export const clamp = (v, min, max) => Math.min(Math.max(v, min), max);
// snap rounds to the nearest step counted from min, then clamps (a step <= 0 only clamps).
export function snap(v, min, max, step) {
  if (!(step > 0)) return clamp(v, min, max);
  const n = Math.round((v - min) / step);
  const d = (String(step).split(".")[1] || "").length; // keeps 0.1 steps free of float noise
  return clamp(+(min + n * step).toFixed(d), min, max);
}
// ratio: position of v in [min, max] as 0..1.
export const ratio = (v, min, max) => clamp((v - min) / (max - min || 1), 0, 1);
// stepBy: move n steps from v, snapped and clamped.
export const stepBy = (v, n, min, max, step) => snap(v + n * (step > 0 ? step : 1), min, max, step);
