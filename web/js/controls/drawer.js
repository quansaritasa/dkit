// drawer.js — side panel with focus trap.
import { btn, el, mods } from "../base/dom.js";

// ---------- Drawer ----------
// drawer({ title, body, side: "left" | "right", width }) -> { el, close }
const FOCUSABLE = 'a[href], button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])';
export function drawer({ title = "", body = "", side = "left", width } = {}) {
  const closeBtn = btn("flat square sm", "x", null, { ariaLabel: "Close" });
  const panel = el("aside", { className: "k-drawer-panel", role: "dialog", ariaModal: "true", tabIndex: -1 },
    el("div", { className: "k-row k-between k-drawer-head" }, el("div", { className: "k-h3", textContent: title }), closeBtn), body);
  const root = el("div", { className: mods("k-drawer", side === "right" ? "right" : "") }, panel);
  if (width) root.style.setProperty("--k-drawer-w", width);
  document.body.append(root);
  const prev = document.activeElement;
  let closed = false;
  const key = (e) => {
    if (e.key === "Escape") return close();
    if (e.key !== "Tab") return;
    const list = [...panel.querySelectorAll(FOCUSABLE)].filter((n) => !n.closest("[hidden]"));
    if (!list.length) { e.preventDefault(); panel.focus(); return; }
    const first = list[0], last = list[list.length - 1];
    if (e.shiftKey && (document.activeElement === first || document.activeElement === panel)) { e.preventDefault(); last.focus(); }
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
  root.onclick = (e) => { if (e.target === root) close(); };
  closeBtn.onclick = close;
  document.addEventListener("keydown", key);
  requestAnimationFrame(() => { root.setAttribute("open", ""); panel.focus(); });
  return { el: root, close };
}
