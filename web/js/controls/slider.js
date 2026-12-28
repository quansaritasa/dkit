// slider.js — pure slider maths: no DOM. Used by the range fill in delegated.js.
export const clamp = (v, min, max) => Math.min(Math.max(v, min), max);
// ratio: position of v in [min, max] as 0..1.
export const ratio = (v, min, max) => clamp((v - min) / (max - min || 1), 0, 1);
