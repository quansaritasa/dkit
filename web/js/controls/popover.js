// popover.js — anchored floating content.
import { el } from "../base/dom.js";
import { closeOn, place } from "./float.js";

// ---------- Popover ----------
// popover(anchor, content, opts) -> close(). Any content (forms, pickers) anchored to an element.
export function popover(anchor, content, opts = {}) {
  const box = el("div", { className: "k-popover", role: "dialog", tabIndex: -1 }, content);
  document.body.append(box);
  place(box, anchor.getBoundingClientRect(), opts.align);
  let cleanup = () => {};
  const close = () => { if (!box.isConnected) return; cleanup(); box.remove(); opts.onClose && opts.onClose(); };
  cleanup = closeOn(box, anchor, close);
  (box.querySelector("input, button, select, textarea") || box).focus({ preventScroll: true });
  return close;
}
