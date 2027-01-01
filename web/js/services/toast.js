// toast.js — kit.toast(msg, intent, ms) and kit.toast.config({ position, ms, max }).
import { el, mods } from "../base/dom.js";
import { createToastQueue } from "../base/toastq.js";

const POSITIONS = ["top-left", "top-center", "top-right", "bottom-left", "bottom-center", "bottom-right"];
const cfg = { position: "bottom-right", ms: 3500, max: 5 };
const queue = createToastQueue({ max: cfg.max });
const nodes = new Map(); // id -> { t, close }
let seq = 0;
let timer = 0;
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

// One timer for the whole stack: fires at the next expiry, closes what ran out, re-arms.
function arm() {
  clearTimeout(timer);
  const wait = queue.next(Date.now());
  if (wait == null) return;
  timer = setTimeout(() => { queue.tick(Date.now()).forEach((d) => nodes.get(d)?.()); arm(); }, wait);
}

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
  const id = ++seq;
  let closing = false;
  const close = () => {
    if (closing) return;
    closing = true;
    queue.dismiss(id);
    nodes.delete(id);
    t.classList.add("k-toast-out");
    t.addEventListener("transitionend", (e) => { if (e.target === t) t.remove(); }); // a child's transition bubbles here too
    setTimeout(() => t.remove(), 400);
  };
  nodes.set(id, close);
  t.onclick = close;
  t.onkeydown = (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); close(); } };
  // pause while the pointer or focus is inside; each source holds once
  const hold = { p: false, f: false };
  const set = (k, on) => {
    if (closing || hold[k] === on) return;
    hold[k] = on;
    on ? queue.pause(id, Date.now()) : queue.resume(id, Date.now());
    if (!on) queue.trim().forEach((d) => nodes.get(d)?.()); // drop what the hold kept over max
    arm();
  };
  t.addEventListener("pointerenter", () => set("p", true));
  t.addEventListener("pointerleave", () => set("p", false));
  t.addEventListener("focusin", () => set("f", true));
  t.addEventListener("focusout", () => set("f", false));
  for (const d of queue.push(id, ms, Date.now())) nodes.get(d)?.();
  arm();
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
  if (o.max != null) { if (!(o.max > 0)) throw new Error("toast max must be a positive number"); cfg.max = o.max; queue.setMax(o.max).forEach((d) => nodes.get(d)?.()); }
  return { ...cfg };
};
