// sidebar.js — collapsible left nav. Markup: .k-sidebar > [data-k-sidebar-toggle] + .k-sidenav > .k-sidenav-item > .k-icon + .k-sidenav-label
// Optional resize: add <div class="k-sidebar-grip" role="separator" aria-orientation="vertical" tabindex="0"> as a child. Drag sets --k-sidebar-w (clamped 10-30rem, dragging far below min collapses); arrows nudge 1rem.
// sidebar(root, collapsed?) -> collapsed state. Omit `collapsed` to toggle. Any [data-k-sidebar-toggle] click toggles its .k-sidebar.
export function sidebar(root, collapsed = !root.hasAttribute("data-collapsed")) {
  root.toggleAttribute("data-collapsed", collapsed);
  root.querySelectorAll("[data-k-sidebar-toggle]").forEach((b) => b.setAttribute("aria-expanded", String(!collapsed)));
  root.querySelectorAll(".k-sidenav-item").forEach((a) => {
    const label = a.querySelector(".k-sidenav-label");
    if (!label) return;
    if (collapsed) { a.dataset.tip = label.textContent; a.dataset.tipPos = "right"; } else { delete a.dataset.tip; delete a.dataset.tipPos; }
  });
  return collapsed;
}

const MIN = 10, MAX = 30; // rem
const remPx = () => parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
const setW = (root, rem) => root.style.setProperty("--k-sidebar-w", Math.min(MAX, Math.max(MIN, rem)) + "rem");

if (typeof document !== "undefined") {
  document.addEventListener("click", (e) => {
    const t = e.target instanceof Element ? e.target.closest("[data-k-sidebar-toggle]") : null;
    const root = t && t.closest(".k-sidebar");
    if (root) sidebar(root);
  });

  document.addEventListener("pointerdown", (e) => {
    const grip = e.target instanceof Element ? e.target.closest(".k-sidebar-grip") : null;
    const root = grip && grip.closest(".k-sidebar");
    if (!root || e.button) return;
    const left = root.getBoundingClientRect().left, r = remPx();
    let raw = 0, moved = false;
    grip.setPointerCapture(e.pointerId);
    root.toggleAttribute("data-resizing", true);
    const end = (commit) => {
      grip.onpointermove = grip.onpointerup = grip.onpointercancel = grip.onlostpointercapture = null;
      root.removeAttribute("data-resizing");
      if (commit && moved && raw < MIN * 0.7) sidebar(root, true);
    };
    grip.onpointermove = (m) => { moved = true; raw = (m.clientX - left) / r; setW(root, raw); };
    grip.onpointerup = () => end(true);
    grip.onpointercancel = grip.onlostpointercapture = () => end(false);
  });

  document.addEventListener("dblclick", (e) => {
    const root = e.target instanceof Element ? e.target.closest(".k-sidebar-grip")?.closest(".k-sidebar") : null;
    if (root) sidebar(root);
  });

  document.addEventListener("keydown", (e) => {
    const root = e.target instanceof Element ? e.target.closest(".k-sidebar-grip")?.closest(".k-sidebar") : null;
    if (!root) return;
    if (e.key === "Enter") return sidebar(root);
    const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (!d) return;
    e.preventDefault();
    setW(root, root.getBoundingClientRect().width / remPx() + d);
  });
}
