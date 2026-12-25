// tree.js — virtualized tree for a navigation menu or a folder/file browser: only the visible rows are in the DOM, so 100k+ nodes stay fast.
// ARIA tree (focus stays on the tree, aria-activedescendant names the row), arrow-key navigation, lazy children.
// Row height is rem (--k-tree-row); JS measures it in px only for the scroll -> row index maths, and re-measures on any resize.
import { el, fire } from "../base/dom.js";
import { isBranch, treeRow } from "./tree-row.js";

let uid = 0;

// tree(nodes, { selected, expanded: [id], load(node) -> Promise<node[]>, onSelect(node, rowEl), actions(node) -> element[], toggleOnClick: true, icons: true, overscan }) -> element
// node: { id, label, icon?, children?: node[], lazy?: true }; ids must be unique.
// children => branch. lazy => branch whose children come from opts.load on first open. Anything else is a leaf. Branches default to the folder icon, leaves to the file icon; icons: false hides them; icons: "emoji" draws 🗂/📂 and a per-kind file glyph. node.icon: a kit icon name, or any text (an emoji).
// row: a <template> that fixes the layout inside every row (the markup stays in the page, code only fills it). Slots, all optional: [data-slot=caret], [data-slot=icon], [data-slot=label] (gets the text), [data-slot=actions] (gets the actions(node) elements, removed when there are none). Without it the row is built as described above.
// toggleOnClick: false makes a click only select a branch; the caret, double-click and Left/Right toggle it (folder view).
// actions: elements (icon buttons) shown at the row's right edge on hover, focus or selection; clicking one never selects or toggles the row. Each row also carries data-id (the node id).
// reveal: false keeps select() and setNodes() from opening the selected node's ancestors; a hidden selection points at its nearest
// visible ancestor instead, and .select(id, true) still reveals on demand. The user opens branches by hand.
// Keyboard: arrows, Home/End, PageUp/Down, Enter/Space. Height: grows to fit, capped by --k-tree-h (default 100dvh), or fill a flex parent. The element has .setNodes(nodes), .select(id, reveal), .expand(id), .collapse(id).
export function tree(nodes, opts = {}) {
  const prefix = `k-tree-${++uid}-`, overscan = opts.overscan ?? 6;
  const open = new Set(opts.expanded || []);
  const meta = new Map(); // node id -> { n, level, parent, size, pos, dom, i }
  let top = nodes, flat = [], sel = opts.selected ?? null, act = null, rowH = 0, start = -1, end = -1, anchor = 0, frame = 0, seq = 0, gen = 0;
  const later = []; // lazy branches listed in `expanded`: loaded once the first flatten ran
  const sizer = el("div", { className: "k-tree-sizer", attrs: { role: "presentation" } });
  const probe = el("div", { className: "k-tree-probe", attrs: { "aria-hidden": "true" } });
  const root = el("div", { className: "k-tree", attrs: { role: "tree", tabindex: "0", "aria-label": opts.label || null } }, probe, sizer);

  const isOpen = (m) => open.has(m.n.id);
  const rowEl = (m) => treeRow(m, { active: m.n.id === act, selected: m.n.id === sel, expanded: isOpen(m) }, opts);

  function index(list, level, parent) {
    list.forEach((n, k) => {
      meta.set(n.id, { n, level, parent, size: list.length, pos: k + 1, dom: prefix + seq++, i: -1 });
      if (n.children) index(n.children, level + 1, meta.get(n.id));
      else if (n.lazy && open.delete(n.id)) later.push(meta.get(n.id));
    });
  }

  function render(force) {
    if (!rowH) return;
    const first = Math.max(0, Math.floor(root.scrollTop / rowH) - overscan);
    const last = Math.min(flat.length, Math.ceil((root.scrollTop + root.clientHeight) / rowH) + overscan);
    if (!force && first === start && last === end) return;
    start = first; end = last;
    sizer.replaceChildren(...flat.slice(first, last).map(rowEl));
    const a = meta.get(act);
    if (a && a.i >= first && a.i < last) root.setAttribute("aria-activedescendant", a.dom);
    else root.removeAttribute("aria-activedescendant");
  }

  // Row height in px: use sizer/n for exact subpixel pitch across 100k+ rows, falling back to the 1-row probe if clamped.
  // It changes on zoom or root font-size change; keep the same row at the top by scaling scrollTop by the same ratio.
  function measure() {
    const p = probe.getBoundingClientRect().height;
    const s = flat.length ? sizer.getBoundingClientRect().height / flat.length : 0;
    const h = s && (!p || Math.abs(s - p) < 0.5) ? s : p;
    if (!h) return;
    const changed = !rowH || Math.abs(h - rowH) > 0.01;
    if (rowH && changed) root.scrollTop = anchor * h;
    rowH = h;
    render(changed);
  }

  // Rebuild the visible-row list from `open`. O(visible rows), never O(all nodes).
  function flatten() {
    flat = [];
    const walk = (list) => list.forEach((n) => {
      const m = meta.get(n.id);
      m.i = flat.push(m) - 1;
      if (open.has(n.id) && n.children) walk(n.children);
    });
    walk(top);
    let a = meta.get(act);
    while (a && flat[a.i] !== a) { a = a.parent; if (a) act = a.n.id; } // active row got hidden: fall back to its closest visible ancestor
    sizer.style.setProperty("--k-tree-n", flat.length);
    if (!flat.length) {
      start = end = -1;
      sizer.replaceChildren();
      root.removeAttribute("aria-activedescendant");
    } else {
      rowH ? render(true) : measure();
    }
    later.splice(0).forEach((m) => setOpen(m, true));
  }

  function reveal(m) {
    if (!rowH) return;
    const t = m.i * rowH, b = t + rowH;
    if (t < root.scrollTop) root.scrollTop = t;
    else if (b > root.scrollTop + root.clientHeight) root.scrollTop = b - root.clientHeight;
    anchor = root.scrollTop / rowH;
    render(true);
  }

  const go = (m) => { act = m.n.id; reveal(m); };

  async function setOpen(m, on) {
    const n = m.n;
    if (!isBranch(n)) return;
    if (on && n.lazy && !n.children) {
      if (m.busy || !opts.load) return;
      const g = gen;
      m.busy = true;
      render(true);
      try {
        const kids = await opts.load(n);
        if (g !== gen) return;
        n.children = kids || [];
        index(n.children, m.level + 1, m);
      } catch (e) { if (g === gen) (opts.onError || console.error)(e, n); return; }
      finally { m.busy = false; if (g === gen) render(true); }
    }
    on ? open.add(n.id) : open.delete(n.id);
    flatten();
  }

  const toggle = (m) => setOpen(m, !isOpen(m));

  function select(id, show = opts.reveal !== false) {
    const m = meta.get(id);
    if (!m) return;
    sel = id;
    let hidden = false;
    if (show) for (let p = m.parent; p; p = p.parent) if (!open.has(p.n.id)) { open.add(p.n.id); hidden = true; } // reveal
    hidden ? flatten() : render(true);
    return m;
  }

  function activate(m) {
    const was = sel;
    select(m.n.id);
    act = m.n.id;
    if (isBranch(m.n) && opts.toggleOnClick !== false) toggle(m);
    else render(true);
    if (sel !== was) fire(root, "change", sel);
    if (opts.onSelect) opts.onSelect(m.n, sizer.querySelector("#" + m.dom));
  }

  function setNodes(next) {
    gen++;
    top = next;
    later.length = 0;
    meta.clear();
    index(next, 1, null);
    if (opts.reveal !== false) for (let p = meta.get(sel)?.parent; p; p = p.parent) open.add(p.n.id);
    act = meta.has(sel) ? sel : meta.has(act) ? act : next[0]?.id ?? null;
    flatten();
  }

  root.addEventListener("scroll", () => {
    if (frame) return;
    frame = requestAnimationFrame(() => { frame = 0; if (rowH) anchor = root.scrollTop / rowH; render(); });
  }, { passive: true });
  sizer.addEventListener("click", (e) => {
    const t = e.target instanceof Element ? e.target : null;
    const row = t && t.closest(".k-tree-item");
    if (!row || t.closest(".k-tree-actions")) return;
    const m = flat[+row.dataset.i];
    if (t.closest(".k-caret")) { act = m.n.id; toggle(m); } else activate(m);
  });
  sizer.addEventListener("dblclick", (e) => {
    const t = e.target instanceof Element ? e.target : null;
    const row = t && t.closest(".k-tree-item");
    if (row && opts.toggleOnClick === false && !t.closest(".k-caret, .k-tree-actions")) toggle(flat[+row.dataset.i]);
  });
  root.addEventListener("keydown", (e) => {
    const m = meta.get(act);
    if (!m || !rowH || e.target !== root) return;
    const page = Math.max(1, Math.floor(root.clientHeight / rowH) - 1), expanded = isBranch(m.n) && isOpen(m);
    const to = { ArrowDown: m.i + 1, ArrowUp: m.i - 1, Home: 0, End: flat.length - 1, PageDown: m.i + page, PageUp: m.i - page }[e.key];
    if (to != null) go(flat[Math.max(0, Math.min(to, flat.length - 1))]);
    else if (e.key === "ArrowRight" && isBranch(m.n) && !expanded) toggle(m);
    else if (e.key === "ArrowRight" && expanded && flat[m.i + 1]?.parent === m) go(flat[m.i + 1]);
    else if (e.key === "ArrowLeft" && expanded) toggle(m);
    else if (e.key === "ArrowLeft" && m.parent) go(m.parent);
    else if (e.key === "Enter" || e.key === " ") activate(m);
    else return;
    e.preventDefault();
  });
  // Fires on attach, container resize and root font-size change (probe height is rem-based).
  const ro = new ResizeObserver(measure);
  ro.observe(root);
  ro.observe(sizer);
  ro.observe(probe);

  root.setNodes = setNodes;
  Object.defineProperty(root, "value", { get: () => sel, set: (id) => { if (meta.has(id)) select(id); else { sel = null; render(true); } } }); // silent, and leaves the focus alone
  const shown = (m) => { while (m && flat[m.i] !== m) m = m.parent; return m; }; // m, or its nearest visible ancestor
  root.select = (id, show) => { const m = shown(select(id, show)); if (m) { go(m); root.focus({ preventScroll: true }); } };
  root.expand = (id) => meta.has(id) && setOpen(meta.get(id), true);
  root.collapse = (id) => meta.has(id) && setOpen(meta.get(id), false);
  root.destroy = () => { gen++; if (frame) { cancelAnimationFrame(frame); frame = 0; } ro.disconnect(); };
  setNodes(nodes);
  return root;
}
