// split-pane.js — which pane a stacked .k-split shows. splitShow(root, "list" | "detail") -> the pane name.
// Writes data-pane on the split (CSS shows one pane when stacked), moves focus into the shown pane and fires a bubbling
// "k-split-pane" event, detail { pane }. list = first pane, detail = second, in DOM order. On a data-side="end" split with
// data-pane the end pane is a sheet: "detail" opens it (focus goes in), "list" closes it and puts focus back where it was.
// [data-k-split-pane="list|detail"] buttons switch their closest .k-split (or the one whose id is in data-k-split-for). Esc closes an open sheet.
const NAMES = ["list", "detail"];
const FOCUSABLE = "[autofocus], a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex='-1'])";
const panes = (root) => [...root.children].filter((c) => !c.classList.contains("k-split-grip"));
const from = new WeakMap();

export function splitShow(root, name) {
  if (!NAMES.includes(name)) throw new RangeError('splitShow: pane must be "list" or "detail"');
  const was = root.dataset.pane;
  if (was === name) return name;
  root.dataset.pane = name;
  const pane = panes(root)[NAMES.indexOf(name)];
  if (pane) {
    const back = from.get(root);
    if (name === "list" && back?.isConnected && root.dataset.side === "end") { from.delete(root); back.focus(); }
    else {
      if (name === "detail" && root.dataset.side === "end") from.set(root, document.activeElement);
      const target = pane.querySelector(FOCUSABLE) || (pane.tabIndex < 0 && pane.setAttribute("tabindex", "-1"), pane);
      target.focus({ preventScroll: true });
    }
  }
  root.dispatchEvent(new CustomEvent("k-split-pane", { bubbles: true, detail: { pane: name } }));
  return name;
}

if (typeof document !== "undefined") {
  document.addEventListener("click", (e) => {
    const b = e.target instanceof Element ? e.target.closest("[data-k-split-pane]") : null;
    if (!b) return;
    const root = b.dataset.kSplitFor ? document.getElementById(b.dataset.kSplitFor) : b.closest(".k-split");
    if (root?.classList.contains("k-split") && NAMES.includes(b.dataset.kSplitPane)) splitShow(root, b.dataset.kSplitPane);
  });
  document.addEventListener("keydown", (e) => {
    if (e.key !== "Escape" || !(e.target instanceof Element)) return;
    const root = e.target.closest(".k-split[data-side='end'][data-pane='detail']");
    const sheet = root && panes(root)[1];
    if (sheet && sheet.contains(e.target) && getComputedStyle(sheet).position === "absolute") { e.preventDefault(); splitShow(root, "list"); }
  });
}
