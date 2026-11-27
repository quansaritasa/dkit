// tree.js — tree view for a navigation menu or a folder/file browser. ARIA tree, arrow-key navigation, lazy children.
import { el, icon, caret } from "./core.js";

// tree(nodes, { selected, expanded: [id], load(node) -> Promise<node[]>, onSelect(node, li), toggleOnClick: true, icons: true }) -> element
// node: { id, label, icon?, children?: node[], lazy?: true }
// children => branch. lazy => branch whose children come from opts.load on first open. Anything else is a leaf.
// Branches default to the folder icon and leaves to the file icon; icons: false hides them (menu navigation).
// toggleOnClick: false makes a click only select a branch; the caret, double-click and Left/Right toggle it (folder view).
// The element has .setNodes(nodes), .select(id), .expand(id) and .collapse(id).
export function tree(nodes, opts = {}) {
  const open = new Set(opts.expanded || []);
  const items = new Map(); // id -> li
  let current = opts.selected ?? null;
  const root = el("ul", { className: "k-tree", attrs: { role: "tree" } });

  const isBranch = (n) => !!(n.children || n.lazy);
  const visible = () => [...root.querySelectorAll('[role="treeitem"]')].filter((li) => !li.parentElement.closest('[role="group"][hidden]'));
  const parentItem = (li) => li.parentElement.closest('[role="treeitem"]');

  function focusItem(li) {
    root.querySelectorAll('[tabindex="0"]').forEach((x) => x.setAttribute("tabindex", "-1"));
    li.setAttribute("tabindex", "0");
    li.focus();
  }

  function fill(li) {
    const level = +li.getAttribute("aria-level");
    li._n.children.forEach((c) => li._g.append(item(c, level + 1)));
  }

  function item(n, level) {
    const branch = isBranch(n);
    const row = el("div", { className: "k-tree-row" });
    row.style.setProperty("--lvl", level - 1);
    const li = el("li", { className: "k-tree-item", attrs: { role: "treeitem", "aria-level": level, "aria-selected": "false", tabindex: "-1" } }, row);
    li._n = n;
    if (branch) {
      li._c = caret(false);
      li._g = el("ul", { attrs: { role: "group", hidden: true } });
      li.setAttribute("aria-expanded", "false");
      row.append(li._c);
    } else row.append(el("span", { className: "k-tree-gap" }));
    if (opts.icons !== false) row.append(icon(n.icon || (branch ? "folder" : "file")));
    row.append(el("span", { className: "k-tree-label", textContent: n.label }));
    if (branch) {
      li.append(li._g);
      if (n.children) fill(li);
      if (open.has(n.id)) setOpen(li, true);
    }
    items.set(n.id, li);
    return li;
  }

  async function setOpen(li, on) {
    const n = li._n;
    if (!li._g) return;
    if (on && n.lazy && !n.children) {
      if (li._busy) return;
      li._busy = true;
      li.setAttribute("aria-busy", "true");
      try { n.children = await opts.load(n); fill(li); }
      catch (e) { (opts.onError || console.error)(e, n); return; }
      finally { li._busy = false; li.removeAttribute("aria-busy"); }
    }
    li.setAttribute("aria-expanded", String(on));
    li._g.hidden = !on;
    li._c.classList.toggle("k-caret-closed", !on);
    on ? open.add(n.id) : open.delete(n.id);
  }

  const toggle = (li) => setOpen(li, li.getAttribute("aria-expanded") !== "true");

  function select(id) {
    const li = items.get(id);
    if (!li) return;
    if (current != null) items.get(current)?.setAttribute("aria-selected", "false");
    current = id;
    li.setAttribute("aria-selected", "true");
    for (let p = parentItem(li); p; p = parentItem(p)) setOpen(p, true); // reveal
    return li;
  }

  function activate(li) {
    select(li._n.id);
    focusItem(li);
    if (li._g && opts.toggleOnClick !== false) toggle(li);
    if (opts.onSelect) opts.onSelect(li._n, li);
  }

  function setNodes(next) {
    items.clear();
    root.replaceChildren(...next.map((n) => item(n, 1)));
    const sel = current != null && select(current);
    (sel || root.firstElementChild)?.setAttribute("tabindex", "0");
  }

  root.addEventListener("click", (e) => {
    const row = e.target.closest(".k-tree-row");
    if (!row) return;
    const li = row.parentElement;
    if (e.target.closest(".k-caret")) { focusItem(li); toggle(li); } else activate(li);
  });
  root.addEventListener("dblclick", (e) => {
    const row = e.target.closest(".k-tree-row");
    if (row && opts.toggleOnClick === false && !e.target.closest(".k-caret")) toggle(row.parentElement);
  });
  root.addEventListener("keydown", (e) => {
    const li = e.target.closest('[role="treeitem"]');
    if (!li || e.target !== li) return;
    const list = visible(), i = list.indexOf(li), expanded = li.getAttribute("aria-expanded");
    const go = { ArrowDown: list[i + 1], ArrowUp: list[i - 1], Home: list[0], End: list[list.length - 1] }[e.key];
    if (go) focusItem(go);
    else if (e.key === "ArrowRight" && expanded === "false") toggle(li);
    else if (e.key === "ArrowRight" && expanded === "true" && li._g.firstElementChild) focusItem(li._g.firstElementChild);
    else if (e.key === "ArrowLeft" && expanded === "true") toggle(li);
    else if (e.key === "ArrowLeft" && parentItem(li)) focusItem(parentItem(li));
    else if (e.key === "Enter" || e.key === " ") activate(li);
    else return;
    e.preventDefault();
  });

  root.setNodes = setNodes;
  root.select = (id) => { const li = select(id); if (li) focusItem(li); };
  root.expand = (id) => items.has(id) && setOpen(items.get(id), true);
  root.collapse = (id) => items.has(id) && setOpen(items.get(id), false);
  setNodes(nodes);
  return root;
}
