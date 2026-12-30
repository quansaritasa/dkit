// winhead.js — the kit.win title row, shared by win, dialog and drawer: title, Maximize/Restore, Close, and a line across the full width.
import { btn, el, icon } from "./dom.js";
import { t } from "./text.js";

// winHead(title, { onMax, onClose, movable = true }) -> { head, title, setMax(on) }
// movable: false drops the grab cursor (a fixed dialog or a drawer). Double-click on the row (not a button) calls onMax.
// No onMax: no Maximize button (a popover or a picker dialog keeps its size).
export function winHead(title, { onMax, onClose, movable = true } = {}) {
  // Bare icon at rest; hover shows a round halo (flat + circle), never a square.
  const ctl = (name, label) => btn("flat sm circle", name, null, { ariaLabel: label, attrs: { "data-tip": label, "data-tip-pos": "bottom" } });
  const maxBtn = onMax ? ctl("maximize", t("maximize")) : null;
  const closeBtn = ctl("x", t("close"));
  const titleEl = el("div", { className: "k-win-title", textContent: title });
  const head = el("div", { className: "k-win-head" + (movable ? "" : " k-win-head-fixed") }, titleEl, ...(maxBtn ? [maxBtn] : []), closeBtn);
  const setMax = (on) => {
    if (!maxBtn) return;
    const tip = t(on ? "restore" : "maximize");
    maxBtn.replaceChildren(icon(on ? "restore" : "maximize"));
    maxBtn.setAttribute("aria-label", tip); maxBtn.dataset.tip = tip;
  };
  if (maxBtn) maxBtn.onclick = () => onMax();
  closeBtn.onclick = () => onClose && onClose();
  head.ondblclick = (e) => { if (onMax && !e.target.closest("button")) onMax(); };
  return { head, title: titleEl, setMax };
}
