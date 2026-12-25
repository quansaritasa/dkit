// winhead.js — the kit.win title row, shared by win, dialog and drawer: title, Maximize/Restore, Close, and a line across the full width.
import { el, icon, iconBtn } from "./dom.js";
import { t } from "./text.js";

// winHead(title, { onMax, onClose, movable = true }) -> { head, title, setMax(on) }
// movable: false drops the grab cursor (a fixed dialog or a drawer). Double-click on the row (not a button) calls onMax.
export function winHead(title, { onMax, onClose, movable = true } = {}) {
  const tipAt = (label) => ({ attrs: { "data-tip": label, "data-tip-pos": "bottom" } });
  const maxBtn = iconBtn("flat sm", "maximize", t("maximize"), tipAt(t("maximize")));
  const closeBtn = iconBtn("flat sm", "x", t("close"), tipAt(t("close")));
  const titleEl = el("div", { className: "k-win-title", textContent: title });
  const head = el("div", { className: "k-win-head" + (movable ? "" : " k-win-head-fixed") }, titleEl, maxBtn, closeBtn);
  const setMax = (on) => {
    const tip = t(on ? "restore" : "maximize");
    maxBtn.replaceChildren(icon(on ? "restore" : "maximize"));
    maxBtn.setAttribute("aria-label", tip); maxBtn.dataset.tip = tip;
  };
  maxBtn.onclick = () => onMax && onMax();
  closeBtn.onclick = () => onClose && onClose();
  head.ondblclick = (e) => { if (onMax && !e.target.closest("button")) onMax(); };
  return { head, title: titleEl, setMax };
}
