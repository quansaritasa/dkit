// sidebar.js — collapsible left nav. Markup: .k-sidebar > [data-k-sidebar-toggle] + .k-sidenav > .k-sidenav-item > .k-icon + .k-sidenav-label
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
