// split/split.js — two panes: a side of --k-side width and a fluid main. Markup: .k-split > side + main [+ grip]
// Side on the right: data-side="end" on .k-split (the side is then the last pane).
// Optional grip: <div class="k-split-grip" role="separator" aria-orientation="vertical" tabindex="0" aria-label="Resize"> as a child.
//   Drag sets --k-side (data-min, default 10rem; data-max, else up to the room main leaves); dragging below 70% of min folds the side,
//   dragging back out unfolds it. Double-click / Enter folds or unfolds; ←/→ nudge 1rem (mirrored in RTL); Home / End jump to min / max.
// Folded: [data-collapsed] shrinks the side to --k-side-rail (0 by default, side hidden). data-rail keeps it shown as a 3.5rem rail.
// Any [data-k-split-toggle] click folds its .k-split: the closest one, or the one whose id is the attribute's value.
// data-k-split-key="name" keeps width and fold in localStorage ("kit-split:name"): restored on load, or by splitRestore(root).
// Grip drag, keys and storage live in base/grip.js. split(root, collapsed?) -> collapsed state. Omit `collapsed` to toggle. Every change fires a bubbling "k-split" event, detail { width, collapsed }.
import { grip as bindGrip } from "../../base/grip.js";

const MIN = 10, MAIN = 10; // rem
const remPx = () => parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
const num = (v, d) => { const n = parseFloat(v); return Number.isFinite(n) ? n : d; };
const isEnd = (root) => root.dataset.side === "end";
const panes = (root) => [...root.children].filter((c) => !c.classList.contains("k-split-grip"));
const side = (root) => { const p = panes(root); return isEnd(root) ? p[p.length - 1] : p[0]; };

// Width limits in rem: data-min / data-max, and main keeps at least --k-split-main (10rem).
function bounds(root) {
  const r = remPx(), cs = getComputedStyle(root);
  const inner = root.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight) - (parseFloat(cs.columnGap) || 0);
  const min = num(root.dataset.min, MIN);
  const room = inner / r - num(cs.getPropertyValue("--k-split-main"), MAIN);
  return { min, max: Math.max(min, Math.min(num(root.dataset.max, Infinity), room)) };
}

// The open width in rem: the --k-side set on the element, else what the side measures now.
function openWidth(root) {
  const set = root.style.getPropertyValue("--k-side");
  if (set) return num(set, MIN);
  const s = side(root);
  return s && !root.hasAttribute("data-collapsed") ? s.getBoundingClientRect().width / remPx() : num(getComputedStyle(root).getPropertyValue("--k-side"), 21.25);
}

function sync(root) {
  const collapsed = root.hasAttribute("data-collapsed");
  g.aria(root);
  const s = side(root);
  if (s) s.toggleAttribute("inert", collapsed && !root.hasAttribute("data-rail"));
  const id = root.id;
  new Set([...document.querySelectorAll("[data-k-split-toggle]"), ...root.querySelectorAll("[data-k-split-toggle]")]).forEach((b) => {
    if ((b.dataset.kSplitToggle ? b.dataset.kSplitToggle === id : b.closest(".k-split") === root)) b.setAttribute("aria-expanded", String(!collapsed));
  });
}

function commit(root) {
  sync(root);
  g.save(root);
  root.dispatchEvent(new CustomEvent("k-split", { bubbles: true, detail: { width: openWidth(root), collapsed: root.hasAttribute("data-collapsed") } }));
}

export function split(root, collapsed = !root.hasAttribute("data-collapsed")) {
  root.toggleAttribute("data-collapsed", collapsed);
  commit(root);
  return collapsed;
}

// Puts back the width and fold saved under data-k-split-key. Builders that add a .k-split after load call this.
export function splitRestore(root) {
  g.restore(root);
  sync(root);
}

// Where a drag measures the side from: the split's inner edge behind the side, plus half the gap.
function edge(root, right) {
  const box = root.getBoundingClientRect(), cs = getComputedStyle(root), gap = (parseFloat(cs.columnGap) || 0) / 2;
  return right ? box.left + parseFloat(cs.paddingLeft) + gap : box.right - parseFloat(cs.paddingRight) - gap;
}

const g = bindGrip({ name: "split", root: ".k-split", sel: ".k-split-grip", prop: "--k-side", live: true, isEnd, edge, width: openWidth, bounds, fold: split, sync, done: commit });

if (typeof document !== "undefined") {
  const restoreAll = () => document.querySelectorAll(".k-split[data-k-split-key]").forEach(splitRestore);
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", restoreAll, { once: true }); else restoreAll();

  document.addEventListener("click", (e) => {
    const t = e.target instanceof Element ? e.target.closest("[data-k-split-toggle]") : null;
    if (!t) return;
    const root = t.dataset.kSplitToggle ? document.getElementById(t.dataset.kSplitToggle) : t.closest(".k-split");
    if (root?.classList.contains("k-split")) split(root);
  });
}
