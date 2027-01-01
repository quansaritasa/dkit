// shell.js — responsive nav for .k-shell[data-nav]. shell(root) -> { size, nav(mode) }.
// data-nav="auto" follows the shell's own width: compact = drawer, medium = rail, expanded and up = full. drawer | rail | full pin it.
// Writes data-size (compact | medium | expanded | large) and data-mode (the nav form now in force) on the shell; CSS keys on data-mode.
// The shell's first-level .k-sidebar is the nav. Rail = its [data-collapsed]; drawer = slides over the page, [data-open] shows it.
import { openDrawer, sidebar } from "./sidebar.js";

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
  openDrawer(side, false); // also lifts inert from the page and clears toggles (in the sidebar or aria-controls) to closed
  sidebar(side, mode === "rail");
  if (mode === "drawer") document.querySelectorAll("[data-k-sidebar-toggle]").forEach((b) => { if (b.getAttribute("aria-controls") === side.id || side.contains(b)) b.setAttribute("aria-expanded", "false"); });
}

// stop: the shell left the page or lost data-nav. Drop its observer and the state CSS keys on.
// An open nav drawer closes first: once data-mode is gone, Escape and the scrim no longer reach it and its inert siblings would stay frozen.
function stop(root) {
  const ro = live.get(root);
  if (!ro) return;
  ro.disconnect();
  live.delete(root);
  const open = root.querySelector(":scope > .k-sidebar[data-open]");
  if (open) openDrawer(open, false);
  if (!root.dataset.nav) { delete root.dataset.mode; delete root.dataset.size; }
}

export function shell(root) {
  if (!live.has(root)) {
    const ro = new ResizeObserver(() => (root.isConnected ? apply(root) : stop(root))); // a removed shell reports size 0: let it go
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
  const SEL = ".k-shell[data-nav]";
  const scan = () => document.querySelectorAll(SEL).forEach((r) => shell(r));
  // A data-nav change re-applies a live shell (or starts a new one); only added nodes need a full rescan.
  const changed = (recs) => {
    for (const m of recs) {
      // An open drawer sidebar removed (re-rendered) frees the siblings it inerted.
      if (m.type === "childList") m.removedNodes.forEach((n) => { if (n._inerted) openDrawer(n, false); });
      if (m.type !== "attributes") continue;
      if (!m.target.matches(SEL)) stop(m.target);
      else if (live.has(m.target)) apply(m.target); else shell(m.target);
    }
    // Rescan only when an added element is or holds a shell; streamed text and plain rows cost one matches() each.
    const hasShell = (n) => n.nodeType === 1 && (n.matches(SEL) || !!n.querySelector(SEL));
    if (recs.some((m) => m.type === "childList" && [...m.addedNodes].some(hasShell))) scan();
  };
  new MutationObserver(changed).observe(document.documentElement, { childList: true, subtree: true, attributeFilter: ["data-nav"] });
  scan();
}
