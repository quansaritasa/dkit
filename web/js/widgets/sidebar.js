// sidebar.js — collapsible left nav. Markup: .k-sidebar > [data-k-sidebar-toggle] + .k-sidenav > .k-sidenav-item > .k-icon + .k-sidenav-label
// Optional resize: add <div class="k-sidebar-grip" role="separator" aria-orientation="vertical" tabindex="0"> as a child. Drag sets --k-sidebar-w
// (clamped 10-30rem, dragging far below min collapses); arrows nudge 1rem, Home / End = 10 / 30rem; base/grip.js does the grip.
// data-k-sidebar-key="name" keeps width and fold in localStorage ("kit-sidebar:name"), restored on load.
// sidebar(root, collapsed?) -> collapsed state. Omit `collapsed` to toggle. Any [data-k-sidebar-toggle] click toggles the .k-sidebar its
// aria-controls names, so the button can sit in a top bar; without aria-controls, the .k-sidebar it is in.
// Groups are <details class="k-sidenav-group">: on the icon rail a click on one opens the sidebar and that group.
// .k-sidebar-end docks it on the far side (right in LTR); drag, arrows and rail tips follow the side the content is on.
import { grip } from "../base/grip.js";

// true when the page content is to the right of the sidebar: a start sidebar in LTR, an end one in RTL
const facesRight = (root) => (getComputedStyle(root).direction === "rtl") === root.classList.contains("k-sidebar-end");
// In a .k-shell[data-mode=drawer] the sidebar is a drawer: the toggle shows or hides it ([data-open]) instead of folding it to a rail.
const drawerOf = (root) => (root.parentElement?.matches(".k-shell[data-mode=drawer]") ? root : null);
// Open acts modal: the shell's other children go inert (no Tab or click behind the scrim), focus moves in and comes back on close.
// Only siblings it inerted itself are freed on close, so an app's own inert survives; the list also works once the sidebar is detached.
export const openDrawer = (root, open = !root.hasAttribute("data-open")) => {
  const was = root.hasAttribute("data-open");
  root.toggleAttribute("data-open", open);
  document.querySelectorAll("[data-k-sidebar-toggle]").forEach((b) => { if (target(b) === root) b.setAttribute("aria-expanded", String(open)); });
  if (open === was) return;
  if (open) (root._inerted = [...(root.parentElement?.children || [])].filter((c) => c !== root && !c.inert)).forEach((c) => { c.inert = true; });
  else { (root._inerted || []).forEach((c) => { c.inert = false; }); root._inerted = null; }
  if (open) {
    root._prev = document.activeElement;
    const first = root.querySelector("a[href], button:not([disabled]), input, select, textarea, [tabindex]:not([tabindex='-1'])");
    (first || root).focus({ preventScroll: true });
  } else if (root._prev) {
    if (root._prev.isConnected) root._prev.focus({ preventScroll: true });
    root._prev = null;
  }
};
const target = (t) => (t.hasAttribute("aria-controls") ? document.getElementById(t.getAttribute("aria-controls")) : t.closest(".k-sidebar"));

export function sidebar(root, collapsed = !root.hasAttribute("data-collapsed")) {
  root.toggleAttribute("data-collapsed", collapsed);
  document.querySelectorAll("[data-k-sidebar-toggle]").forEach((b) => { if (target(b) === root) b.setAttribute("aria-expanded", String(!collapsed)); });
  root.querySelectorAll(".k-sidenav-item, .k-sidebar-account").forEach((a) => {
    const label = a.querySelector(".k-sidenav-label, .k-sidebar-text > :first-child");
    if (!label) return;
    if (collapsed) { a.dataset.tip = label.textContent; a.dataset.tipPos = facesRight(root) ? "right" : "left"; } else { delete a.dataset.tip; delete a.dataset.tipPos; }
  });
  g.aria(root);
  g.save(root);
  return collapsed;
}

const remPx = () => parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
const edge = (root, right) => { const b = root.getBoundingClientRect(); return right ? b.left : b.right; };
// Open width in rem: the --k-sidebar-w set in rem on it, else what it measures now.
const width = (root) => { const w = root.style.getPropertyValue("--k-sidebar-w").trim(); return w.endsWith("rem") ? parseFloat(w) : root.getBoundingClientRect().width / remPx(); };
const g = grip({
  name: "sidebar", root: ".k-sidebar", sel: ".k-sidebar-grip", prop: "--k-sidebar-w", isEnd: (root) => root.classList.contains("k-sidebar-end"), edge,
  width, bounds: () => ({ min: 10, max: 30 }), fold: sidebar, sync: (root) => g.aria(root),
  done: (root) => sidebar(root, root.hasAttribute("data-collapsed")),
});

if (typeof document !== "undefined") {
  document.addEventListener("click", (e) => {
    const t = e.target instanceof Element ? e.target.closest("[data-k-sidebar-toggle]") : null;
    const root = t && target(t);
    if (root) return drawerOf(root) ? openDrawer(drawerOf(root)) : sidebar(root);
    const open = e.target instanceof Element && (e.target.matches(".k-shell[data-mode=drawer]") || e.target.closest(".k-sidebar[data-open] a.k-sidenav-item[href]")) ? e.target.closest(".k-shell")?.querySelector(":scope > .k-sidebar[data-open]") : null;
    if (open) return openDrawer(open, false); // a click on the scrim, or on a nav link
    const group = e.target instanceof Element ? e.target.closest(".k-sidebar[data-collapsed] .k-sidenav-group > summary")?.parentElement : null;
    if (!group) return;
    e.preventDefault(); // its own toggle would close an open group
    group.open = true;
    sidebar(group.closest(".k-sidebar"), false);
  });

  const restoreAll = () => document.querySelectorAll(".k-sidebar[data-k-sidebar-key]").forEach((r) => { if (g.restore(r)) sidebar(r, r.hasAttribute("data-collapsed")); });
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", restoreAll, { once: true }); else restoreAll();

  // Escape closes only the topmost layer: a modal dialog or an open menu/popover above the nav drawer takes it first.
  const overlayOpen = () => { try { return !!document.querySelector("dialog:modal, :popover-open"); } catch { return !!document.querySelector("dialog[open]"); } };
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !e.defaultPrevented && !overlayOpen()) document.querySelectorAll(".k-shell[data-mode=drawer] > .k-sidebar[data-open]").forEach((d) => openDrawer(d, false));
  });
}
