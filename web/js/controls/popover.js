// popover.js — anchored floating content.
import { el, focusInput } from "../base/dom.js";
import { anchorTo, closeOn, place, release } from "./float.js";
import { winHead } from "../base/winhead.js";
import { chrome as paint } from "../base/chrome.js";

// ---------- Popover ----------
// popover(anchor, content, { align, onClose, focusInput, label, title, foot, chrome }) -> close(). Any content (forms, pickers) anchored to an element.
// title adds the kit.win head (title, Close); foot fills a button strip under the content; chrome styles both, as on dialog and drawer.
// Nothing is focused on open; focusInput: true focuses the first text field. Only one popover is open at a time.
const topLayer = typeof HTMLElement !== "undefined" && !!HTMLElement.prototype.showPopover;
let openPopover = null;
export function popover(anchor, content, opts = {}) {
  if (openPopover) openPopover(null, false);
  const chrome = opts.chrome || {};
  const h = opts.title && chrome.head !== false ? winHead(opts.title, { movable: false, onClose: () => close(null, true) }) : null;
  const strip = opts.foot ? el("div", { className: "k-popover-foot" }, opts.foot) : null;
  paint(h && h.head, strip, chrome);
  const framed = h || strip ? [...(h ? [h.head] : []), el("div", { className: "k-popover-body" }, content), ...(strip ? [strip] : [])] : [content];
  const box = el("div", { className: "k-popover", role: "dialog", ariaLabel: opts.label || opts.title || null, tabIndex: -1, attrs: { popover: topLayer ? "manual" : null } }, ...framed);
  ((anchor && anchor.closest && anchor.closest("dialog")) || document.body).append(box);
  if (topLayer) box.showPopover();
  if (!anchorTo(box, anchor, opts.align)) place(box, anchor.getBoundingClientRect(), opts.align);
  if (anchor && anchor.setAttribute) anchor.setAttribute("aria-expanded", "true");
  let cleanup = () => {};
  const close = (_v, restore = false) => {
    if (!box.isConnected) return;
    cleanup();
    release(box);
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
