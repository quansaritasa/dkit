// split.js — two panes: a side of --k-side width and a fluid main. Markup: .k-split > side + main [+ grip]
// Side on the right: data-side="end" on .k-split (the side is then the last pane).
// Optional grip: <div class="k-split-grip" role="separator" aria-orientation="vertical" tabindex="0" aria-label="Resize"> as a child.
//   Drag sets --k-side (data-min, default 10rem; data-max, else up to the room main leaves); dragging below 70% of min folds the side,
//   dragging back out unfolds it. Double-click / Enter folds or unfolds; ←/→ nudge 1rem; Home / End jump to min / max.
// Folded: [data-collapsed] shrinks the side to --k-side-rail (0 by default, side hidden). data-rail keeps it shown as a 3.5rem rail.
// Any [data-k-split-toggle] click folds its .k-split: the closest one, or the one whose id is the attribute's value.
// data-k-split-key="name" keeps width and fold in localStorage ("kit-split:name"): restored on load, or by splitRestore(root).
// split(root, collapsed?) -> collapsed state. Omit `collapsed` to toggle. Every change fires a bubbling "k-split" event, detail { width, collapsed }.
const MIN = 10, MAIN = 10, NUDGE = 1; // rem
const remPx = () => parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
const num = (v, d) => { const n = parseFloat(v); return Number.isFinite(n) ? n : d; };
const isEnd = (root) => root.dataset.side === "end";
const grip = (root) => [...root.children].find((c) => c.classList.contains("k-split-grip"));
const panes = (root) => [...root.children].filter((c) => !c.classList.contains("k-split-grip"));
const side = (root) => { const p = panes(root); return isEnd(root) ? p[p.length - 1] : p[0]; };
const rootOf = (t) => { const g = t instanceof Element ? t.closest(".k-split-grip") : null; return g && g.parentElement?.classList.contains("k-split") ? g.parentElement : null; };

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

const setWidth = (root, rem) => { const { min, max } = bounds(root); root.style.setProperty("--k-side", +Math.min(max, Math.max(min, rem)).toFixed(3) + "rem"); };

function sync(root) {
  const collapsed = root.hasAttribute("data-collapsed");
  const g = grip(root);
  if (g) {
    const { min, max } = bounds(root);
    g.setAttribute("aria-valuemin", "0");
    g.setAttribute("aria-valuemax", String(Math.round(max)));
    g.setAttribute("aria-valuenow", String(collapsed ? 0 : Math.round(Math.max(min, openWidth(root)))));
  }
  const s = side(root);
  if (s) s.toggleAttribute("inert", collapsed && !root.hasAttribute("data-rail"));
  const id = root.id;
  new Set([...document.querySelectorAll("[data-k-split-toggle]"), ...root.querySelectorAll("[data-k-split-toggle]")]).forEach((b) => {
    if ((b.dataset.kSplitToggle ? b.dataset.kSplitToggle === id : b.closest(".k-split") === root)) b.setAttribute("aria-expanded", String(!collapsed));
  });
}

function commit(root) {
  sync(root);
  const key = root.dataset.kSplitKey, collapsed = root.hasAttribute("data-collapsed");
  if (key) try { localStorage.setItem("kit-split:" + key, JSON.stringify({ w: root.style.getPropertyValue("--k-side"), c: collapsed })); } catch {}
  root.dispatchEvent(new CustomEvent("k-split", { bubbles: true, detail: { width: openWidth(root), collapsed } }));
}

export function split(root, collapsed = !root.hasAttribute("data-collapsed")) {
  root.toggleAttribute("data-collapsed", collapsed);
  commit(root);
  return collapsed;
}

// Puts back the width and fold saved under data-k-split-key. Builders that add a .k-split after load call this.
export function splitRestore(root) {
  const key = root.dataset.kSplitKey;
  let saved = null;
  if (key) try { saved = JSON.parse(localStorage.getItem("kit-split:" + key)); } catch {}
  if (saved?.w) root.style.setProperty("--k-side", saved.w);
  if (saved) root.toggleAttribute("data-collapsed", !!saved.c);
  sync(root);
}

if (typeof document !== "undefined") {
  const restoreAll = () => document.querySelectorAll(".k-split[data-k-split-key]").forEach(splitRestore);
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", restoreAll, { once: true }); else restoreAll();

  document.addEventListener("click", (e) => {
    const t = e.target instanceof Element ? e.target.closest("[data-k-split-toggle]") : null;
    if (!t) return;
    const root = t.dataset.kSplitToggle ? document.getElementById(t.dataset.kSplitToggle) : t.closest(".k-split");
    if (root?.classList.contains("k-split")) split(root);
  });

  document.addEventListener("pointerdown", (e) => {
    const root = rootOf(e.target);
    if (!root || e.button) return;
    e.preventDefault();
    const g = grip(root), r = remPx(), box = root.getBoundingClientRect(), cs = getComputedStyle(root), end = isEnd(root);
    const gap = parseFloat(cs.columnGap) || 0, padL = parseFloat(cs.paddingLeft), padR = parseFloat(cs.paddingRight);
    const { min } = bounds(root);
    g.setPointerCapture(e.pointerId);
    root.toggleAttribute("data-resizing", true);
    let moved = false;
    const stop = (keep) => {
      g.onpointermove = g.onpointerup = g.onpointercancel = g.onlostpointercapture = null;
      root.removeAttribute("data-resizing");
      if (keep && moved) commit(root);
    };
    g.onpointermove = (m) => {
      moved = true;
      const px = end ? box.right - padR - m.clientX - gap / 2 : m.clientX - box.left - padL - gap / 2;
      const raw = px / r, fold = raw < min * 0.7;
      root.toggleAttribute("data-collapsed", fold);
      if (!fold) setWidth(root, raw);
      sync(root);
    };
    g.onpointerup = () => stop(true);
    g.onpointercancel = g.onlostpointercapture = () => stop(true);
  });

  document.addEventListener("dblclick", (e) => { const root = rootOf(e.target); if (root) split(root); });

  document.addEventListener("focusin", (e) => { const root = rootOf(e.target); if (root) sync(root); });

  document.addEventListener("keydown", (e) => {
    const root = rootOf(e.target);
    if (!root) return;
    if (e.key === "Enter" || e.key === " ") { e.preventDefault(); split(root); return; }
    const { min, max } = bounds(root);
    const step = { ArrowLeft: -NUDGE, ArrowRight: NUDGE }[e.key];
    let w;
    if (step != null) w = openWidth(root) + (isEnd(root) ? -step : step);
    else if (e.key === "Home") w = min;
    else if (e.key === "End") w = max;
    else return;
    e.preventDefault();
    if (root.hasAttribute("data-collapsed")) {
      if (step != null && (isEnd(root) ? -step : step) < 0) return; // already folded: shrinking does nothing
      root.removeAttribute("data-collapsed");
      if (step != null) w = min;
    }
    setWidth(root, w);
    commit(root);
  });
}
