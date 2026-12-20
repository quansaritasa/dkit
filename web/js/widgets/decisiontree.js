import { btn, caret, el, iconBtn } from "../base/dom.js";

// decisiontree(nodes, { whenLabel, thenLabel, maxDepth, onChange(nodes) }) -> element
// An editable if-this-then-that tree. node: { label, text, children?: node[] }. label is the condition (whenLabel, default "When"), text is what to do once it holds (thenLabel, default "Then"), children are the branches that can follow that action.
// Each row has two inputs, a caret that collapses its branches, "add branch below" and remove; an Add button under the list adds a top-level branch. maxDepth (default 5) caps the levels, and the add button of the last level is hidden.
// The element has .value() -> fresh node array read from the DOM (blank rows included, the caller validates) and .setNodes(nodes), which does not fire onChange. onChange gets value() after every edit.
export function decisiontree(nodes = [], opts = {}) {
  const { whenLabel = "When", thenLabel = "Then", maxDepth = 5 } = opts;
  const list = el("ul", { className: "k-dtree-list" });
  const root = el("div", { className: "k-dtree" }, list);
  const changed = () => { const v = root.value(); root.dispatchEvent(new CustomEvent("change", { bubbles: true, detail: v })); opts.onChange?.(v); };

  function node(n, depth) {
    const kids = el("ul", { className: "k-dtree-list k-dtree-kids" });
    const when = el("input", { className: "k-input k-dtree-when", value: n.label || "", placeholder: whenLabel, ariaLabel: whenLabel, spellcheck: false, oninput: changed });
    const then = el("input", { className: "k-input k-dtree-then", value: n.text || "", placeholder: thenLabel, ariaLabel: thenLabel, spellcheck: false, oninput: changed });
    const arrow = caret(true);
    const toggle = el("button", { type: "button", className: "k-btn k-btn-flat k-btn-square k-btn-xs k-dtree-toggle", ariaLabel: "Show or hide branches" }, arrow);
    const add = iconBtn("flat xs", "plus", "Add branch below");
    const del = iconBtn("flat xs", "trash", "Remove");
    const li = el("li", { className: "k-dtree-node" },
      el("div", { className: "k-dtree-row" }, toggle, when, then, el("span", { className: "k-dtree-actions" }, add, del)), kids);
    // sync keeps the caret honest: no branches means nothing to collapse.
    li.sync = () => {
      toggle.toggleAttribute("data-leaf", !kids.children.length);
      toggle.ariaExpanded = String(!kids.hidden);
      arrow.classList.toggle("k-caret-closed", kids.hidden);
    };
    toggle.onclick = () => { kids.hidden = !kids.hidden; li.sync(); };
    add.hidden = depth + 1 >= maxDepth;
    add.onclick = () => {
      const child = node({}, depth + 1);
      kids.hidden = false;
      kids.append(child);
      li.sync();
      child.querySelector(".k-dtree-when").focus();
      changed();
    };
    del.onclick = () => {
      const parent = li.parentElement;
      li.remove();
      parent.closest(".k-dtree-node")?.sync();
      changed();
    };
    for (const c of n.children || []) kids.append(node(c, depth + 1));
    li.sync();
    li.read = () => ({ label: when.value, text: then.value, children: [...kids.children].map((k) => k.read()) });
    return li;
  }

  const addTop = btn("flat sm", "plus", "Add branch", { className: "k-dtree-add" });
  addTop.onclick = () => {
    const n = node({}, 0);
    list.append(n);
    n.querySelector(".k-dtree-when").focus();
    changed();
  };
  root.append(addTop);
  root.value = () => [...list.children].map((n) => n.read());
  root.setNodes = (next) => list.replaceChildren(...next.map((n) => node(n, 0)));
  root.setNodes(nodes);
  return root;
}
