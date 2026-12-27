// tree.js — virtualized tree for a navigation menu or a folder/file browser: only the visible rows are in the DOM, so 100k+ nodes stay fast.
// ARIA tree (focus stays on the tree, aria-activedescendant names the row), arrow-key navigation, lazy children.
// Row height is rem (--k-tree-row); JS measures it in px only for the scroll -> row index maths, and re-measures on any resize.
import { el, fire } from "../../base/dom.js";
import { geom } from "./geom.js";
import { bindInput } from "./input.js";
import { bindDrag } from "./drag.js";
import { isBranch, treeRow } from "./row.js";

let uid = 0;

// tree(nodes, { selected, expanded: [id], load(node) -> Promise<node[]>, onSelect(node, rowEl), actions(node) -> element[], toggleOnClick: true, icons: true, overscan,
//              multi, onPick(ids), wrap, drag: { canDrop(ids, target), onDrop(ids, target) } }) -> element
// node: { id, label, icon?, children?: node[], lazy?: true }; ids must be unique.
// children => branch. lazy => branch whose children come from opts.load on first open. Anything else is a leaf. Branches default to the folder icon, leaves to the file icon; icons: false hides them; icons: "emoji" draws 🗂/📂 and a per-kind file glyph. node.icon: a kit icon name, or any text (an emoji).
// row: a <template> that fixes the layout inside every row (the markup stays in the page, code only fills it). Slots, all optional: [data-slot=caret], [data-slot=icon], [data-slot=label] (gets the text), [data-slot=actions] (gets the actions(node) elements, removed when there are none). Without it the row is built as described above.
// toggleOnClick: false makes a click only select a branch; the caret, double-click and Left/Right toggle it (folder view).
// actions: elements (icon buttons) shown at the row's right edge on hover, focus or selection; clicking one never selects or toggles the row. Each row also carries data-id (the node id).
// reveal: false keeps select() and setNodes() from opening the selected node's ancestors; a hidden selection points at its nearest
// visible ancestor instead, and .select(id, true) still reveals on demand. The user opens branches by hand.
// multi: Mod+click adds or drops a row, Shift+click and Shift+arrows pick a range, Mod+A picks every shown row (input.js). The picked
// ids fire "pick" (detail: ids) and onPick(ids); .picked() reads them, .pick(ids) sets them silently. A plain click still selects one.
// wrap: long names wrap instead of being cut; rows are measured, so the tree stays virtualized (geom.js).
// drag: rows drag with the pointer onto a branch, or onto the empty space below the rows (target null). A dragged picked row
// carries every picked row. canDrop(ids, target) -> boolean (default: not onto itself or inside itself); onDrop(ids, target) (drag.js).
// Keyboard: arrows, Home/End, PageUp/Down, Enter/Space. Height: grows to fit, capped by --k-tree-h (default 100dvh), or fill a flex parent. The element has .setNodes(nodes), .select(id, reveal), .expand(id), .collapse(id).
export function tree(nodes, opts = {}) {
  const prefix = `k-tree-${++uid}-`, overscan = opts.overscan ?? 6;
  const sizer = el("div", { className: "k-tree-sizer", attrs: { role: "presentation" } });
  const probe = el("div", { className: "k-tree-probe", attrs: { "aria-hidden": "true" } });
  const root = el("div", { className: "k-tree", attrs: { role: "tree", tabindex: "0", "aria-label": opts.label || null, "aria-multiselectable": opts.multi ? "true" : null, "data-wrap": !!opts.wrap } }, probe, sizer);
  // S: the state every part of the tree reads (input.js, drag.js)
  const S = { opts, root, sizer, open: new Set(opts.expanded || []), meta: new Map(), flat: [], sel: opts.selected ?? null, act: null,
    picked: new Set(opts.multi && opts.selected != null ? [opts.selected] : []), pickFrom: null, g: geom(!!opts.wrap), drag: null };
  let top = nodes, start = -1, end = -1, anchor = 0, frame = 0, seq = 0, gen = 0, width = 0;
  const later = []; // lazy branches listed in `expanded`: loaded once the first flatten ran
  const { meta, open, g } = S;
  const isOpen = (m) => open.has(m.n.id);
  S.isPicked = (id) => (opts.multi ? S.picked.has(id) : id === S.sel);
  const rowEl = (m) => {
    const r = treeRow(m, { active: m.n.id === S.act, selected: S.isPicked(m.n.id), expanded: isOpen(m), dragging: S.drag?.ids.has(m.n.id), drop: S.drag?.drop === m.n.id }, opts);
    if (g.wrap) r.style.top = g.top(m.i) + "px";
    return r;
  };

  function index(list, level, parent) {
    list.forEach((n, k) => {
      meta.set(n.id, { n, level, parent, size: list.length, pos: k + 1, dom: prefix + seq++, i: -1 });
      if (n.children) index(n.children, level + 1, meta.get(n.id));
      else if (n.lazy && open.delete(n.id)) later.push(meta.get(n.id));
    });
  }

  function render(force, depth = 0) {
    if (!g.rowH) return;
    const first = Math.max(0, g.at(root.scrollTop) - overscan);
    const last = Math.min(S.flat.length, g.at(root.scrollTop + root.clientHeight) + 1 + overscan);
    if (!force && first === start && last === end) return;
    start = first; end = last;
    sizer.replaceChildren(...S.flat.slice(first, last).map(rowEl));
    const shift = g.learn(sizer.children, root.scrollTop); // wrap: real heights; moves the rows and keeps the view still
    if (shift != null) {
      sizer.style.height = g.total() + "px";
      for (const r of sizer.children) r.style.top = g.top(+r.dataset.i) + "px";
      if (shift) root.scrollTop += shift;
      if (depth < 3) return render(true, depth + 1);
    }
    const a = meta.get(S.act);
    if (a && a.i >= first && a.i < last) root.setAttribute("aria-activedescendant", a.dom);
    else root.removeAttribute("aria-activedescendant");
  }

  // Row height in px: use sizer/n for exact subpixel pitch across 100k+ rows, falling back to the 1-row probe if clamped.
  // It changes on zoom or root font-size change; keep the same row at the top by scaling scrollTop. Wrapped rows also forget their heights on a new width.
  function measure() {
    const p = probe.getBoundingClientRect().height;
    const s = !g.wrap && S.flat.length ? sizer.getBoundingClientRect().height / S.flat.length : 0;
    const h = s && (!p || Math.abs(s - p) < 0.5) ? s : p;
    if (!h) return;
    const changed = !g.rowH || Math.abs(h - g.rowH) > 0.01, wide = g.wrap && root.clientWidth !== width;
    width = root.clientWidth;
    if (g.rowH && changed && !g.wrap) root.scrollTop = anchor * h;
    g.rowH = h;
    if (g.wrap && (changed || wide)) { g.forget(); g.reset(S.flat); sizer.style.height = g.total() + "px"; }
    render(changed || wide);
  }

  // Rebuild the visible-row list from `open`. O(visible rows), never O(all nodes).
  function flatten() {
    const flat = (S.flat = []);
    const walk = (list) => list.forEach((n) => {
      const m = meta.get(n.id);
      m.i = flat.push(m) - 1;
      if (open.has(n.id) && n.children) walk(n.children);
    });
    walk(top);
    let a = meta.get(S.act);
    while (a && flat[a.i] !== a) { a = a.parent; if (a) S.act = a.n.id; } // active row got hidden: fall back to its closest visible ancestor
    sizer.style.setProperty("--k-tree-n", flat.length);
    g.reset(flat);
    if (g.wrap) sizer.style.height = g.total() + "px";
    if (!flat.length) {
      start = end = -1;
      sizer.replaceChildren();
      root.removeAttribute("aria-activedescendant");
    } else {
      g.rowH ? render(true) : measure();
    }
    later.splice(0).forEach((m) => setOpen(m, true));
  }

  function reveal(m) { // wrapped rows learn their height once drawn, which can push m out again: settle in a few passes
    for (let k = 0; g.rowH && k < 4; k++) {
      const t = g.top(m.i), b = t + g.height(m.i);
      const y = t < root.scrollTop ? t : b > root.scrollTop + root.clientHeight ? b - root.clientHeight : null;
      if (y != null) root.scrollTop = y;
      anchor = root.scrollTop / g.rowH;
      render(true);
      if (y == null || !g.wrap) break;
    }
  }

  async function setOpen(m, on) {
    const n = m.n;
    if (!isBranch(n)) return;
    if (on && n.lazy && !n.children) {
      if (m.busy || !opts.load) return;
      const at = gen;
      m.busy = true;
      render(true);
      try {
        const kids = await opts.load(n);
        if (at !== gen) return;
        n.children = kids || [];
        index(n.children, m.level + 1, m);
      } catch (e) { if (at === gen) (opts.onError || console.error)(e, n); return; }
      finally { m.busy = false; if (at === gen) render(true); }
    }
    on ? open.add(n.id) : open.delete(n.id);
    flatten();
  }

  function select(id, show = opts.reveal !== false) {
    const m = meta.get(id);
    if (!m) return;
    S.sel = id;
    if (opts.multi) S.picked = new Set([id]);
    let hidden = false;
    if (show) for (let p = m.parent; p; p = p.parent) if (!open.has(p.n.id)) { open.add(p.n.id); hidden = true; } // reveal
    hidden ? flatten() : render(true);
    return m;
  }

  function activate(m) {
    const was = S.sel, many = opts.multi && S.picked.size !== 1;
    select(m.n.id);
    S.act = m.n.id; S.pickFrom = m.n.id;
    if (isBranch(m.n) && opts.toggleOnClick !== false) S.toggle(m);
    else render(true);
    if (S.sel !== was) fire(root, "change", S.sel);
    if (opts.multi && (many || S.sel !== was)) S.emitPick();
    if (opts.onSelect) opts.onSelect(m.n, sizer.querySelector("#" + m.dom));
  }

  function setNodes(next) {
    gen++;
    top = next;
    later.length = 0;
    meta.clear();
    index(next, 1, null);
    if (opts.reveal !== false) for (let p = meta.get(S.sel)?.parent; p; p = p.parent) open.add(p.n.id);
    S.act = meta.has(S.sel) ? S.sel : meta.has(S.act) ? S.act : next[0]?.id ?? null;
    for (const id of S.picked) if (!meta.has(id)) S.picked.delete(id);
    flatten();
  }

  Object.assign(S, { render, setOpen, activate, toggle: (m) => setOpen(m, !isOpen(m)), isOpen,
    go: (m) => { S.act = m.n.id; reveal(m); }, emitPick: () => { const ids = [...S.picked]; fire(root, "pick", ids); if (opts.onPick) opts.onPick(ids); } });
  root.addEventListener("scroll", () => {
    if (frame) return;
    frame = requestAnimationFrame(() => { frame = 0; if (g.rowH) anchor = root.scrollTop / g.rowH; render(); });
  }, { passive: true });
  bindInput(S);
  const unDrag = opts.drag ? bindDrag(S) : () => {};
  const ro = new ResizeObserver(measure); // attach, container resize and root font-size change (probe height is rem-based)
  ro.observe(root);
  if (!g.wrap) ro.observe(sizer);
  ro.observe(probe);

  root.setNodes = setNodes;
  Object.defineProperty(root, "value", { get: () => S.sel, set: (id) => { if (meta.has(id)) select(id); else { S.sel = null; S.picked.clear(); render(true); } } }); // silent, and leaves the focus alone
  const shown = (m) => { while (m && S.flat[m.i] !== m) m = m.parent; return m; }; // m, or its nearest visible ancestor
  root.select = (id, show) => { const m = shown(select(id, show)); if (m) { S.go(m); root.focus({ preventScroll: true }); } };
  root.expand = (id) => meta.has(id) && setOpen(meta.get(id), true); root.collapse = (id) => meta.has(id) && setOpen(meta.get(id), false);
  root.picked = () => (opts.multi ? [...S.picked] : S.sel == null ? [] : [S.sel]);
  root.pick = (ids) => { if (!opts.multi) return; S.picked = new Set((ids || []).filter((id) => meta.has(id))); render(true); }; // silent
  root.destroy = () => { gen++; if (frame) { cancelAnimationFrame(frame); frame = 0; } ro.disconnect(); unDrag(); };
  setNodes(nodes);
  return root;
}
