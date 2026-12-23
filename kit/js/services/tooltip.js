// tooltip.js — draws data-tip in the top layer, so no dialog, window or scroller can clip it.
// Without the popover API the CSS tooltip in nav.css stays.
import { el } from "../base/dom.js";

const WAIT = 250, GAP = 8, EDGE = 4; // ms, px, px
let owner = null, tip = null, timer = 0, tipSeq = 0, prevDesc = null;

function hide() {
  clearTimeout(timer);
  if (owner && tip) {
    if (prevDesc) owner.setAttribute("aria-describedby", prevDesc);
    else owner.removeAttribute("aria-describedby");
  }
  if (tip) tip.remove();
  owner = tip = prevDesc = null;
}

function place(a) {
  const w = tip.offsetWidth, h = tip.offsetHeight, vw = innerWidth, vh = innerHeight;
  let side = owner.dataset.tipPos || "top";
  if (side === "top" && a.top - GAP - h < EDGE) side = "bottom";
  else if (side === "bottom" && a.bottom + GAP + h > vh - EDGE) side = "top";
  else if (side === "left" && a.left - GAP - w < EDGE) side = "right";
  else if (side === "right" && a.right + GAP + w > vw - EDGE) side = "left";
  const x = side === "left" ? a.left - GAP - w : side === "right" ? a.right + GAP : a.left + (a.width - w) / 2;
  const y = side === "top" ? a.top - GAP - h : side === "bottom" ? a.bottom + GAP : a.top + (a.height - h) / 2;
  tip.style.left = Math.max(EDGE, Math.min(x, vw - w - EDGE)) + "px";
  tip.style.top = Math.max(EDGE, Math.min(y, vh - h - EDGE)) + "px";
}

function show() {
  if (!owner.isConnected || !owner.dataset.tip) return hide();
  const id = "k-tip-" + ++tipSeq;
  tip = el("div", { id, role: "tooltip", className: "k-tip", popover: "manual", textContent: owner.dataset.tip });
  prevDesc = owner.getAttribute("aria-describedby");
  owner.setAttribute("aria-describedby", prevDesc ? prevDesc + " " + id : id);
  (owner.closest("dialog") || document.body).append(tip); // inside a modal dialog, or it would be inert
  tip.showPopover();
  place(owner.getBoundingClientRect());
}

function enter(node) {
  const next = node && node.closest ? node.closest("[data-tip]") : null;
  if (next === owner) return;
  hide();
  if (!next) return;
  owner = next;
  timer = setTimeout(show, WAIT);
}

if (typeof HTMLElement !== "undefined" && HTMLElement.prototype.showPopover) {
  document.documentElement.setAttribute("data-k-tips", "");
  document.addEventListener("pointerover", (e) => enter(e.target));
  document.addEventListener("pointerout", (e) => {
    if (owner && !owner.contains(e.relatedTarget) && !(tip && tip.contains(e.relatedTarget))) hide();
  });
  document.addEventListener("focusin", (e) => { if (e.target instanceof Element && e.target.matches(":focus-visible")) enter(e.target); });
  document.addEventListener("focusout", hide);
  // A press or a scroll makes the label or the position stale.
  document.addEventListener("click", hide, true);
  document.addEventListener("pointerdown", hide, true);
  document.addEventListener("scroll", hide, true);
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") hide(); }, true);
}
