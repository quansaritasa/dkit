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

document.addEventListener("click", (e) => {
  const t = e.target.closest("[data-k-sidebar-toggle]");
  const root = t && t.closest(".k-sidebar");
  if (root) sidebar(root);
});

const MIN = 10, MAX = 30; // rem
const remPx = () => parseFloat(getComputedStyle(document.documentElement).fontSize);
const setW = (root, rem) => root.style.setProperty("--k-sidebar-w", Math.min(MAX, Math.max(MIN, rem)) + "rem");

document.addEventListener("pointerdown", (e) => {
  const grip = e.target.closest(".k-sidebar-grip");
  const root = grip && grip.closest(".k-sidebar");
  if (!root || e.button) return;
  const left = root.getBoundingClientRect().left, r = remPx();
  let raw = 0;
  grip.setPointerCapture(e.pointerId);
  root.toggleAttribute("data-resizing", true);
  grip.onpointermove = (m) => { raw = (m.clientX - left) / r; setW(root, raw); };
  grip.onpointerup = () => {
    grip.onpointermove = grip.onpointerup = null;
    root.removeAttribute("data-resizing");
    if (raw && raw < MIN * 0.7) sidebar(root, true);
  };
});

document.addEventListener("dblclick", (e) => {
  const root = e.target.closest(".k-sidebar-grip")?.closest(".k-sidebar");
  if (root) sidebar(root);
});

document.addEventListener("keydown", (e) => {
  const root = e.target.closest(".k-sidebar-grip")?.closest(".k-sidebar");
  if (!root) return;
  if (e.key === "Enter") return sidebar(root);
  const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
  if (!d) return;
  e.preventDefault();
  setW(root, root.getBoundingClientRect().width / remPx() + d);
});
