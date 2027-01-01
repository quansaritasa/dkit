// drawer.js — side panel: a modal <dialog> (top layer, inert page, native focus trap and Escape).
import { clamp, closeOutside, el, focusInput } from "../base/dom.js";
import { winHead } from "../base/winhead.js";
import { chrome as paint } from "../base/chrome.js";
import { t } from "../base/text.js";

// ---------- Drawer ----------
// drawer({ title, body, foot, side: "left" | "right" | "top" | "bottom", width, height, resize, onresize, focusInput, chrome }) -> { el, close, setSide }
// foot fills a button strip under the body; chrome ({ head, line, headBg, headInk, footLine, footBg, footInk }) styles head and strip, head: false drops the head.
// Nothing is focused on open; focusInput: true focuses the first text field. The kit.win head (Maximize fills the screen, Close) sits above a scrolling body.
// width sizes a left/right drawer, height a top/bottom one. resize adds a drag grip on the inner edge (arrows resize too, dblclick resets);
// onresize(rem) fires when a drag or key press ends, so the app can remember the size. setSide moves an open drawer to another edge.
const SIDES = ["left", "right", "top", "bottom"], RANGE = { min: 12, max: 90 }; // rem; CSS also caps the panel at 90vw / 90vh
let drwSeq = 0;
export function drawer({ title = "", body = "", foot = null, side = "left", width, height, resize = false, onresize, focusInput: focusFirst = false, chrome = {} } = {}) {
  const tid = title ? "k-drw-t-" + ++drwSeq : "";
  const h = chrome.head === false ? null : winHead(title, { movable: false, onClose: () => close(), onMax: () => h.setMax(root.toggleAttribute("data-max")) });
  if (h && tid) h.title.id = tid;
  const strip = foot ? el("div", { className: "k-drawer-foot" }, foot) : null;
  paint(h && h.head, strip, chrome);
  const named = tid && h ? { "aria-labelledby": tid } : { "aria-label": title || t("drawer") }; // no title: a generic name, never none
  const root = el("dialog", { className: "k-drawer", attrs: named },
    ...(h ? [h.head] : []), el("div", { className: "k-drawer-body" }, body), ...(strip ? [strip] : []));
  if (width) root.style.setProperty("--k-drawer-w", width);
  if (height) root.style.setProperty("--k-drawer-h", height);
  const setSide = (s) => {
    side = SIDES.includes(s) ? s : "left";
    for (const x of SIDES) root.classList.toggle("k-drawer-" + x, x === side);
    if (grip) grip.setAttribute("aria-orientation", side === "top" || side === "bottom" ? "horizontal" : "vertical");
  };
  const grip = resize ? el("div", { className: "k-drawer-grip", role: "separator", ariaLabel: t("resizeDrawer"), tabIndex: 0 }) : null;
  if (grip) root.append(grip);
  setSide(side);
  document.body.append(root);
  const prev = document.activeElement;
  let closed = false;
  const close = () => {
    if (closed) return;
    closed = true;
    root.classList.add("k-drawer-out");
    // Focus goes back only once the dialog is closed: while it is modal the page is inert and focus() does nothing.
    setTimeout(() => { root.close(); root.remove(); prev && prev.isConnected && prev.focus && prev.focus(); }, 250);
  };
  // Escape is the dialog's own cancel; md-editor's full-screen chart takes it first.
  root.addEventListener("cancel", (e) => { e.preventDefault(); if (!root.querySelector(".mermaid-fullscreen-overlay")) close(); });
  if (grip) attachGrip(grip, root, () => side, onresize, { ...RANGE, ...(resize === true ? {} : resize) });
  closeOutside(root, close);
  root.showModal();
  if (focusFirst) focusInput(root); else if (root.contains(document.activeElement)) document.activeElement.blur(); // nothing is focused on open
  return { el: root, close, setSide };
}

// attachGrip drags the panel's inner edge. The size lives in --k-drawer-w (left/right) or --k-drawer-h (top/bottom) on the drawer root.
function attachGrip(grip, root, side, onresize, { min, max }) {
  const rem = () => parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
  const vert = () => side() === "top" || side() === "bottom";
  const prop = () => (vert() ? "--k-drawer-h" : "--k-drawer-w");
  const size = () => { const r = root.getBoundingClientRect(); return (vert() ? r.height : r.width) / rem(); };
  const set = (v) => root.style.setProperty(prop(), clamp(v, min, max) + "rem");
  const done = () => onresize && onresize(size(), side());
  grip.onpointerdown = (e) => {
    grip.setPointerCapture(e.pointerId);
    const end = () => { grip.onpointermove = grip.onpointerup = grip.onpointercancel = grip.onlostpointercapture = null; done(); };
    grip.onpointermove = (m) => {
      const r = root.getBoundingClientRect(), s = side();
      set((s === "left" ? m.clientX - r.left : s === "right" ? r.right - m.clientX : s === "top" ? m.clientY - r.top : r.bottom - m.clientY) / rem());
    };
    grip.onpointerup = grip.onpointercancel = grip.onlostpointercapture = end;
  };
  grip.ondblclick = () => { root.style.removeProperty(prop()); done(); };
  grip.onkeydown = (e) => {
    const grow = { left: "ArrowRight", right: "ArrowLeft", top: "ArrowDown", bottom: "ArrowUp" }[side()];
    const shrink = { left: "ArrowLeft", right: "ArrowRight", top: "ArrowUp", bottom: "ArrowDown" }[side()];
    if (e.key !== grow && e.key !== shrink) return;
    e.preventDefault();
    set(size() + (e.key === grow ? 1 : -1));
    done();
  };
}
