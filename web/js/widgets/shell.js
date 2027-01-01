// shell.js — responsive nav for .k-shell[data-nav]. shell(root) -> { size, nav(mode) }.
// data-nav="auto" follows the shell's own width: compact = drawer, medium = rail, expanded and up = full. drawer | rail | full pin it.
// Writes data-size (compact | medium | expanded | large) and data-mode (the nav form now in force) on the shell; CSS keys on data-mode.
// The shell's first-level .k-sidebar is the nav. Rail = its [data-collapsed]; drawer = slides over the page, [data-open] shows it.
import { sidebar } from "./sidebar.js";

const SIZES = [[37.5, "compact"], [52.5, "medium"], [75, "expanded"]];
const MODES = ["drawer", "rail", "full"];
const live = new WeakMap();
const remPx = () => parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
const sizeOf = (root) => { const w = root.clientWidth / remPx(); return (SIZES.find(([max]) => w < max) || [0, "large"])[1]; };

function apply(root) {
  const size = sizeOf(root), pin = root.dataset.nav;
  const mode = MODES.includes(pin) ? pin : { compact: "drawer", medium: "rail" }[size] || "full";
  const was = root.dataset.mode;
  root.dataset.size = size;
  root.dataset.mode = mode;
  if (mode === was) return;
  const side = root.querySelector(":scope > .k-sidebar");
  if (!side) return;
  side.removeAttribute("data-open");
  sidebar(side, mode === "rail");
  if (mode === "drawer") document.querySelectorAll("[data-k-sidebar-toggle]").forEach((b) => { if (b.getAttribute("aria-controls") === side.id) b.setAttribute("aria-expanded", "false"); });
}

export function shell(root) {
  if (!live.has(root)) {
    const ro = new ResizeObserver(() => apply(root));
    ro.observe(root);
    live.set(root, ro);
    apply(root);
  }
  return {
    get size() { return root.dataset.size || sizeOf(root); },
    nav(mode) {
      if (mode !== undefined) { root.dataset.nav = mode; apply(root); }
      return root.dataset.mode;
    },
  };
}

if (typeof document !== "undefined" && typeof ResizeObserver !== "undefined") {
  const scan = () => document.querySelectorAll(".k-shell[data-nav]").forEach((r) => shell(r));
  // A data-nav change re-applies a live shell (or starts a new one); only added nodes need a full rescan.
  const changed = (recs) => {
    for (const m of recs) {
      if (m.type !== "attributes" || !m.target.matches(".k-shell[data-nav]")) continue;
      if (live.has(m.target)) apply(m.target); else shell(m.target);
    }
    if (recs.some((m) => m.type === "childList" && m.addedNodes.length)) scan();
  };
  new MutationObserver(changed).observe(document.documentElement, { childList: true, subtree: true, attributeFilter: ["data-nav"] });
  scan();
}
