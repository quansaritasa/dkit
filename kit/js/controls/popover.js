// popover.js — anchored floating content.
import { el, focusInput } from "../base/dom.js";
import { closeOn, place } from "./float.js";

// ---------- Popover ----------
// popover(anchor, content, { align, onClose, focusInput, label }) -> close(). Any content (forms, pickers) anchored to an element.
// Nothing is focused on open; focusInput: true focuses the first text field. Only one popover is open at a time.
const topLayer = typeof HTMLElement !== "undefined" && !!HTMLElement.prototype.showPopover;
let openPopover = null;
export function popover(anchor, content, opts = {}) {
  if (openPopover) openPopover(null, false);
  const box = el("div", { className: "k-popover", role: "dialog", ariaLabel: opts.label || null, tabIndex: -1, attrs: { popover: topLayer ? "manual" : null } }, content);
  ((anchor && anchor.closest && anchor.closest("dialog")) || document.body).append(box);
  if (topLayer) box.showPopover();
  place(box, anchor.getBoundingClientRect(), opts.align);
  if (anchor && anchor.setAttribute) anchor.setAttribute("aria-expanded", "true");
  let cleanup = () => {};
  const close = (_v, restore = false) => {
    if (!box.isConnected) return;
    cleanup();
    box.remove();
    if (openPopover === close) openPopover = null;
    if (anchor && anchor.setAttribute) {
      anchor.setAttribute("aria-expanded", "false");
      if (restore && anchor.focus) anchor.focus({ preventScroll: true });
    }
    opts.onClose && opts.onClose();
  };
  openPopover = close;
  cleanup = closeOn(box, anchor, close);
  if (opts.focusInput) focusInput(box);
  return close;
}
