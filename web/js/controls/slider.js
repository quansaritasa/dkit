// slider.js — pure slider maths: no DOM. Used by the range fill in delegated.js.
export const clamp = (v, min, max) => Math.min(Math.max(v, min), max);
// snap: v rounded to the nearest step from min, clamped to [min, max]; step <= 0 only clamps.
export const snap = (v, min, max, step) => (step > 0 ? clamp(min + Math.round((v - min) / step) * step, min, max) : clamp(v, min, max));
// stepBy: move v by n steps (negative goes down), snapped and clamped.
export const stepBy = (v, min, max, step, n) => snap(v + n * (step > 0 ? step : 1), min, max, step);
// ratio: position of v in [min, max] as 0..1.
export const ratio = (v, min, max) => clamp((v - min) / (max - min || 1), 0, 1);
