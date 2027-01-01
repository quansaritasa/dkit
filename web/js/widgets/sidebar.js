// sidebar.js — collapsible left nav. Markup: .k-sidebar > [data-k-sidebar-toggle] + .k-sidenav > .k-sidenav-item > .k-icon + .k-sidenav-label
// Optional resize: add <div class="k-sidebar-grip" role="separator" aria-orientation="vertical" tabindex="0"> as a child. Drag sets --k-sidebar-w (clamped 10-30rem, dragging far below min collapses); arrows nudge 1rem.
// sidebar(root, collapsed?) -> collapsed state. Omit `collapsed` to toggle. Any [data-k-sidebar-toggle] click toggles the .k-sidebar its
// aria-controls names, so the button can sit in a top bar; without aria-controls, the .k-sidebar it is in.
// Groups are <details class="k-sidenav-group">: on the icon rail a click on one opens the sidebar and that group.
// .k-sidebar-end docks it on the far side (right in LTR); drag, arrows and rail tips follow the side the content is on.
// true when the page content is to the right of the sidebar: a start sidebar in LTR, an end one in RTL
const facesRight = (root) => (getComputedStyle(root).direction === "rtl") === root.classList.contains("k-sidebar-end");
// In a .k-shell[data-mode=drawer] the sidebar is a drawer: the toggle shows or hides it ([data-open]) instead of folding it to a rail.
const drawerOf = (root) => (root.parentElement?.matches(".k-shell[data-mode=drawer]") ? root : null);
// Open acts modal: the shell's other children go inert (no Tab or click behind the scrim), focus moves in and comes back on close.
export const openDrawer = (root, open = !root.hasAttribute("data-open")) => {
  const was = root.hasAttribute("data-open");
  root.toggleAttribute("data-open", open);
  document.querySelectorAll("[data-k-sidebar-toggle]").forEach((b) => { if (target(b) === root) b.setAttribute("aria-expanded", String(open)); });
  if (open === was) return;
  [...(root.parentElement?.children || [])].forEach((c) => { if (c !== root) c.inert = open; });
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
  return collapsed;
}

const MIN = 10, MAX = 30; // rem
const remPx = () => parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
const setW = (root, rem) => root.style.setProperty("--k-sidebar-w", Math.min(MAX, Math.max(MIN, rem)) + "rem");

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

  document.addEventListener("pointerdown", (e) => {
    const grip = e.target instanceof Element ? e.target.closest(".k-sidebar-grip") : null;
    const root = grip && grip.closest(".k-sidebar");
    if (!root || e.button) return;
    const box = root.getBoundingClientRect(), r = remPx(), right = facesRight(root);
    let raw = 0, moved = false;
    grip.setPointerCapture(e.pointerId);
    root.toggleAttribute("data-resizing", true);
    const end = (commit) => {
      grip.onpointermove = grip.onpointerup = grip.onpointercancel = grip.onlostpointercapture = null;
      root.removeAttribute("data-resizing");
      if (commit && moved && raw < MIN * 0.7) sidebar(root, true);
    };
    grip.onpointermove = (m) => { moved = true; raw = (right ? m.clientX - box.left : box.right - m.clientX) / r; setW(root, raw); };
    grip.onpointerup = () => end(true);
    grip.onpointercancel = grip.onlostpointercapture = () => end(false);
  });

  document.addEventListener("dblclick", (e) => {
    const root = e.target instanceof Element ? e.target.closest(".k-sidebar-grip")?.closest(".k-sidebar") : null;
    if (root) sidebar(root);
  });

  // Escape closes only the topmost layer: a modal dialog or an open menu/popover above the nav drawer takes it first.
  const overlayOpen = () => { try { return !!document.querySelector("dialog:modal, :popover-open"); } catch { return !!document.querySelector("dialog[open]"); } };
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !e.defaultPrevented && !overlayOpen()) document.querySelectorAll(".k-shell[data-mode=drawer] > .k-sidebar[data-open]").forEach((d) => openDrawer(d, false));
    const root = e.target instanceof Element ? e.target.closest(".k-sidebar-grip")?.closest(".k-sidebar") : null;
    if (!root) return;
    if (e.key === "Enter") return sidebar(root);
    const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key] * (facesRight(root) ? 1 : -1);
    if (!d) return;
    e.preventDefault();
    setW(root, root.getBoundingClientRect().width / remPx() + d);
  });
}
