// drawer.js — side panel with focus trap.
import { closeOutside, el, focusInput } from "../base/dom.js";
import { winHead } from "../base/winhead.js";
import { t } from "../base/text.js";

// ---------- Drawer ----------
// drawer({ title, body, side: "left" | "right" | "top" | "bottom", width, height, resize, onresize, focusInput }) -> { el, close, setSide }
// Nothing is focused on open; focusInput: true focuses the first text field. The kit.win head (Maximize fills the screen, Close) sits above a scrolling body.
// width sizes a left/right drawer, height a top/bottom one. resize adds a drag grip on the inner edge (arrows resize too, dblclick resets);
// onresize(rem) fires when a drag or key press ends, so the app can remember the size. setSide moves an open drawer to another edge.
const SIDES = ["left", "right", "top", "bottom"], RANGE = { min: 12, max: 90 }; // rem; CSS also caps the panel at 90vw / 90vh
const FOCUSABLE = 'a[href], button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])';
let drwSeq = 0;
export function drawer({ title = "", body = "", side = "left", width, height, resize = false, onresize, focusInput: focusFirst = false } = {}) {
  const tid = title ? "k-drw-t-" + ++drwSeq : "";
  const h = winHead(title, { movable: false, onClose: () => close(), onMax: () => h.setMax(root.toggleAttribute("data-max")) });
  if (tid) h.title.id = tid;
  const panel = el("aside", { className: "k-drawer-panel", role: "dialog", ariaModal: "true", tabIndex: -1, attrs: { "aria-labelledby": tid || null } },
    h.head, el("div", { className: "k-drawer-body" }, body));
  const root = el("div", { className: "k-drawer" }, panel);
  if (width) root.style.setProperty("--k-drawer-w", width);
  if (height) root.style.setProperty("--k-drawer-h", height);
  const setSide = (s) => {
    side = SIDES.includes(s) ? s : "left";
    for (const x of SIDES) root.classList.toggle("k-drawer-" + x, x === side);
    if (grip) grip.setAttribute("aria-orientation", side === "top" || side === "bottom" ? "horizontal" : "vertical");
  };
  const grip = resize ? el("div", { className: "k-drawer-grip", role: "separator", ariaLabel: t("resizeDrawer"), tabIndex: 0 }) : null;
  if (grip) panel.append(grip);
  setSide(side);
  document.body.append(root);
  const prev = document.activeElement;
  let closed = false;
  const key = (e) => {
    if (document.querySelector("dialog:modal")) return; // the dialog on top takes Escape and Tab
    if (e.key === "Escape") return panel.querySelector(".mermaid-fullscreen-overlay") ? undefined : close(); // Esc closes md-editor's full-screen chart first
    if (e.key !== "Tab") return;
    const list = [...panel.querySelectorAll(FOCUSABLE)].filter((n) => !n.closest("[hidden]"));
    if (!list.length) { e.preventDefault(); panel.focus(); return; }
    const first = list[0], last = list[list.length - 1];
    if (!panel.contains(document.activeElement)) { e.preventDefault(); (e.shiftKey ? last : first).focus(); }
    else if (e.shiftKey && (document.activeElement === first || document.activeElement === panel)) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  };
  const close = () => {
    if (closed) return;
    closed = true;
    root.removeAttribute("open");
    document.removeEventListener("keydown", key);
    setTimeout(() => root.remove(), 250);
    prev && prev.focus && prev.focus();
  };
  if (grip) attachGrip(grip, panel, root, () => side, onresize, { ...RANGE, ...(resize === true ? {} : resize) });
  closeOutside(root, close);
  document.addEventListener("keydown", key);
  requestAnimationFrame(() => { if (closed) return; root.setAttribute("open", ""); if (focusFirst) focusInput(panel); });
  return { el: root, close, setSide };
}

// attachGrip drags the panel's inner edge. The size lives in --k-drawer-w (left/right) or --k-drawer-h (top/bottom) on the drawer root.
function attachGrip(grip, panel, root, side, onresize, { min, max }) {
  const rem = () => parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
  const vert = () => side() === "top" || side() === "bottom";
  const prop = () => (vert() ? "--k-drawer-h" : "--k-drawer-w");
  const size = () => { const r = panel.getBoundingClientRect(); return (vert() ? r.height : r.width) / rem(); };
  const set = (v) => root.style.setProperty(prop(), Math.min(max, Math.max(min, v)) + "rem");
  const done = () => onresize && onresize(size(), side());
  grip.onpointerdown = (e) => {
    grip.setPointerCapture(e.pointerId);
    const end = () => { grip.onpointermove = grip.onpointerup = grip.onpointercancel = grip.onlostpointercapture = null; done(); };
    grip.onpointermove = (m) => {
      const r = panel.getBoundingClientRect(), s = side();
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
