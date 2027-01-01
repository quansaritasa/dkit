// tree.js — virtualized tree for a navigation menu or a folder/file browser: only the visible rows are in the DOM, so 100k+ nodes stay fast.
// ARIA tree (focus stays on the tree, aria-activedescendant names the row), arrow-key navigation, lazy children.
// Row height is rem (--k-tree-row); JS measures it in px only for the scroll -> row index maths, and re-measures on any resize.
import { el, fire } from "../../base/dom.js";
import { geom } from "./geom.js";
import { bindInput } from "./input.js";
import { bindDrag } from "./drag.js";
import { bindPaint } from "./paint.js";
import { isBranch, treeRow } from "./row.js";

let uid = 0;

// tree(nodes, { selected, expanded: [id], load(node) -> Promise<node[]>, onSelect(node, rowEl), actions(node) -> element[], toggleOnClick: true, icons: true, overscan,
//              multi, onPick(ids), onActive(node), wrap, tiles, decorate(rowEl, node), drag: { canDrop(ids, target), onDrop(ids, target) } }) -> element
// node: { id, label, icon?, children?: node[], lazy?: true, header?: true }; ids must be unique.
// header: a group heading row (.k-tree-head) such as a date or a file kind: never selected, picked, dragged or dropped on; arrows skip it.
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
// tiles: leaves draw as tiles (.k-tree-tile, sized by --k-tree-tile-w/-h/-gap) side by side under their parent; branches and
// headers stay rows. Up/Down keep the column, Left/Right step along. .setTiles(on) switches. decorate(rowEl, node): runs on every drawn row.
// onActive(node): the keyboard moved the active row (arrows, Home/End, PageUp/Down), so an app can open what the reader lands on.
// .reveal(id) opens the ancestors and scrolls to a row without selecting it; .setActive(id) moves the active row, picks unchanged; .expanded() and .setExpanded(ids) read and set the open branches.
// Keyboard: arrows, Home/End, PageUp/Down, Enter/Space. Height: grows to fit, capped by --k-tree-h (default 100dvh), or fill a flex parent. The element has .setNodes(nodes), .select(id, reveal), .expand(id), .collapse(id).
export function tree(nodes, opts = {}) {
  const prefix = `k-tree-${++uid}-`;
  const sizer = el("div", { className: "k-tree-sizer", attrs: { role: "presentation" } });
  const probe = el("div", { className: "k-tree-probe", attrs: { "aria-hidden": "true" } });
  const tprobe = el("div", { className: "k-tree-probe-tile", attrs: { "aria-hidden": "true" } });
  const root = el("div", { className: "k-tree", attrs: { role: "tree", tabindex: "0", "aria-label": opts.label || null, "aria-multiselectable": opts.multi ? "true" : null, "data-wrap": !!opts.wrap, "data-tiles": !!opts.tiles } }, probe, tprobe, sizer);
  // S: the state every part of the tree reads (input.js, drag.js)
  const S = { opts, root, sizer, probe, tprobe, open: new Set(opts.expanded || []), meta: new Map(), flat: [], sel: opts.selected ?? null, act: null,
    picked: new Set(opts.multi && opts.selected != null ? [opts.selected] : []), pickFrom: null, g: geom(!!opts.wrap, !!opts.tiles, (m) => !m.n.header && !isBranch(m.n)), drag: null };
  let top = nodes, seq = 0, gen = 0;
  const later = []; // lazy branches listed in `expanded`: loaded once the first flatten ran
  const { meta, open, g } = S;
  const isOpen = (m) => open.has(m.n.id);
  S.isPicked = (id) => (opts.multi ? S.picked.has(id) : id === S.sel);

  function index(list, level, parent) {
    const size = list.filter((n) => !n.header).length;
    let pos = 0;
    list.forEach((n) => {
      meta.set(n.id, { n, level, parent, size, pos: n.header ? 0 : ++pos, dom: prefix + seq++, i: -1 });
      if (n.children) index(n.children, level + 1, meta.get(n.id));
      else if (n.lazy && open.delete(n.id)) later.push(meta.get(n.id));
    });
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
    sizer.style.height = g.plain ? "" : g.total() + "px";
    if (!flat.length) P.clear();
    else g.rowH ? P.render(true) : P.measure();
    later.splice(0).forEach((m) => setOpen(m, true));
  }

  async function setOpen(m, on) {
    const n = m.n;
    if (!isBranch(n)) return;
    if (on && n.lazy && !n.children) {
      if (m.busy || !opts.load) return;
      const at = gen;
      m.busy = true;
      P.render(true);
      try {
        const kids = await opts.load(n);
        if (at !== gen) return;
        n.children = kids || [];
        index(n.children, m.level + 1, m);
      } catch (e) { if (at === gen) (opts.onError || console.error)(e, n); return; }
      finally { m.busy = false; if (at === gen) P.render(true); }
    }
    on ? open.add(n.id) : open.delete(n.id);
    flatten();
  }

  function select(id, show = opts.reveal !== false) {
    const m = meta.get(id);
    if (!m || m.n.header) return;
    S.sel = id;
    if (opts.multi) S.picked = new Set([id]);
    let hidden = false;
    if (show) for (let p = m.parent; p; p = p.parent) if (!open.has(p.n.id)) { open.add(p.n.id); hidden = true; } // reveal
    hidden ? flatten() : P.render(true);
    return m;
  }

  function activate(m) {
    const was = S.sel, many = opts.multi && S.picked.size !== 1;
    select(m.n.id);
    S.act = m.n.id; S.pickFrom = m.n.id;
    if (isBranch(m.n) && opts.toggleOnClick !== false) S.toggle(m);
    else P.render(true);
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
    S.act = meta.has(S.sel) ? S.sel : meta.has(S.act) ? S.act : next.find((n) => !n.header)?.id ?? null;
    for (const id of S.picked) if (!meta.has(id)) S.picked.delete(id);
    flatten();
  }

  const P = bindPaint(S, opts.overscan ?? 6);
  Object.assign(S, { render: P.render, setOpen, activate, toggle: (m) => setOpen(m, !isOpen(m)), isOpen,
    go: (m) => { S.act = m.n.id; P.reveal(m); }, emitPick: () => { const ids = [...S.picked]; fire(root, "pick", ids); if (opts.onPick) opts.onPick(ids); } });
  bindInput(S);
  const unDrag = opts.drag ? bindDrag(S) : () => {};
  const ro = new ResizeObserver(P.measure); // attach, container resize and root font-size change (probe height is rem-based)
  ro.observe(root);
  if (g.plain) ro.observe(sizer);
  ro.observe(probe);
  ro.observe(tprobe);

  root.setNodes = setNodes;
  Object.defineProperty(root, "value", { get: () => S.sel, set: (id) => { if (meta.has(id)) select(id); else { S.sel = null; S.picked.clear(); P.render(true); } } }); // silent, and leaves the focus alone
  const shown = (m) => { while (m && S.flat[m.i] !== m) m = m.parent; return m; }; // m, or its nearest visible ancestor
  root.select = (id, show) => { const m = shown(select(id, show)); if (m) { S.go(m); root.focus({ preventScroll: true }); } };
  root.expand = (id) => meta.has(id) && setOpen(meta.get(id), true); root.collapse = (id) => meta.has(id) && setOpen(meta.get(id), false);
  root.picked = () => (opts.multi ? [...S.picked] : S.sel == null ? [] : [S.sel]);
  root.pick = (ids) => { if (!opts.multi) return; S.picked = new Set((ids || []).filter((id) => meta.has(id))); P.render(true); }; // silent
  // reveal: open the ancestors and scroll the row into view; selection and focus stay where they are
  root.reveal = (id) => {
    const m = meta.get(id);
    if (!m) return false;
    let opened = false;
    for (let p = m.parent; p; p = p.parent) if (!open.has(p.n.id)) { open.add(p.n.id); opened = true; }
    if (opened) flatten();
    P.reveal(m);
    return true;
  };
  // setActive: move the keyboard's active row (ring and scroll) to a drawn row; picks, the selection and onActive stay as they are
  root.setActive = (id) => { const m = shown(meta.get(id)); if (!m || m.n.id !== id) return false; S.go(m); return true; };
  root.expanded = () => [...open].filter((id) => meta.has(id));
  root.setExpanded = (ids) => { open.clear(); for (const id of ids || []) { const m = meta.get(id); if (m && isBranch(m.n)) m.n.lazy && !m.n.children ? later.push(m) : open.add(id); } flatten(); };
  root.setTiles = (on) => { if (g.tiles === !!on) return; g.tiles = !!on; root.toggleAttribute("data-tiles", g.tiles); g.width = 0; flatten(); P.measure(); };
  root.destroy = () => { gen++; P.stop(); ro.disconnect(); unDrag(); };
  setNodes(nodes);
  return root;
}
