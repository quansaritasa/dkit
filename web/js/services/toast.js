// toast.js — kit.toast(msg, intent, ms) and kit.toast.config({ position, ms }).
import { el, mods } from "../base/dom.js";

const POSITIONS = ["top-left", "top-center", "top-right", "bottom-left", "bottom-center", "bottom-right"];
const cfg = { position: "bottom-right", ms: 3500 };
let host = null;
const top = typeof HTMLElement !== "undefined" && !!HTMLElement.prototype.showPopover;

// raise puts the stack back on top of the top layer: a modal dialog opened after it would otherwise cover it.
function raise() {
  if (!top) return;
  if (host.matches(":popover-open")) host.hidePopover();
  host.showPopover();
}

// accept old/short words: ok->success, bad->danger
const intentOf = (w) => ({ ok: "success", bad: "danger", error: "danger", warning: "warn" }[w] || w || "info");

// ms <= 0 or Infinity: stays until clicked. Omit ms to use the configured default.
export function toast(msg, intent = "info", ms = cfg.ms) {
  if (!host || !host.isConnected) host = document.body.appendChild(el("div", { className: "k-toasts", role: "status", ariaLive: "polite", attrs: { popover: top ? "manual" : null } }));
  host.dataset.pos = cfg.position;
  const kind = intentOf(intent);
  const t = host.appendChild(el("div", {
    className: mods("k-toast", kind),
    role: kind === "danger" ? "alert" : "status",
    tabIndex: 0,
    textContent: msg,
  }));
  raise();
  let closing = false;
  let auto = 0;
  const close = () => {
    if (closing) return;
    closing = true;
    clearTimeout(auto);
    t.classList.add("k-toast-out");
    t.addEventListener("animationend", () => t.remove(), { once: true });
    setTimeout(() => t.remove(), 400);
  };
  t.onclick = close;
  t.onkeydown = (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); close(); } };
  if (ms > 0 && Number.isFinite(ms)) auto = setTimeout(close, ms);
  return t;
}

// Set the defaults once: toast.config({ position: "top-center", ms: 6000 }). Returns the current settings.
toast.config = (o = {}) => {
  if (o.position != null) {
    if (!POSITIONS.includes(o.position)) throw new Error("toast position must be one of " + POSITIONS.join(", "));
    cfg.position = o.position;
    if (host) host.dataset.pos = cfg.position;
  }
  if (o.ms != null) cfg.ms = o.ms;
  return { ...cfg };
};
