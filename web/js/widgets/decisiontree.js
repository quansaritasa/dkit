import { btn, caret, el, fire, iconBtn } from "../base/dom.js";
import { t } from "../base/text.js";

// decisiontree(nodes, { whenLabel, thenLabel, fields, maxDepth, onChange(nodes) }) -> element
// An editable if-this-then-that tree. node: { label, text, children?: node[] }. label is the condition (whenLabel, default "When"), text is what to do once it holds (thenLabel, default "Then"), children are the branches that can follow that action.
// fields replaces the two inputs with any number: [{ key, label, hint?, grow? }], one input per field reading node[key]; each gets a caption above it
// (label, with hint as its tooltip) because placeholders vanish once a row is filled. grow (default 1) is its share of the row width.
// Each row has its inputs, a caret that collapses its branches, "add branch below" and remove; an Add button under the list adds a top-level branch. maxDepth (default 5) caps the levels, and the add button of the last level is hidden.
// The element has .value, a fresh node array read from the DOM (blank rows included, the caller validates) and .setNodes(nodes), the same as setting .value; neither fires. "change" and onChange get the value after every edit.
// .value keeps a node's other props (an id, say) as they were given, so a caller's own keys survive an edit.
export function decisiontree(nodes = [], opts = {}) {
  const { whenLabel = t("when"), thenLabel = t("then"), maxDepth = 5 } = opts;
  const captions = !!opts.fields;
  const fields = opts.fields || [{ key: "label", label: whenLabel }, { key: "text", label: thenLabel }];
  const cls = (key) => (key === "label" ? "k-dtree-when" : key === "text" ? "k-dtree-then" : `k-dtree-f-${key}`);
  const list = el("ul", { className: "k-dtree-list" });
  const root = el("div", { className: "k-dtree" }, list);
  const changed = () => { const v = root.value; fire(root, "change", v); opts.onChange?.(v); };

  function node(n, depth) {
    const kids = el("ul", { className: "k-dtree-list k-dtree-kids" });
    const inputs = fields.map((f) => el("input", { className: `k-input ${cls(f.key)}`, value: n[f.key] || "", placeholder: captions ? "" : f.label, ariaLabel: f.label, spellcheck: false, oninput: changed, onchange: (e) => e.stopPropagation() }));
    const cells = captions ? fields.map((f, i) => el("label", { className: "k-dtree-field", title: f.hint || "", style: `flex-grow: ${f.grow ?? 1}` }, el("span", { className: "k-dtree-cap" }, f.label), inputs[i])) : inputs;
    const arrow = caret(true);
    const toggle = el("button", { type: "button", className: "k-btn k-btn-flat k-btn-square k-btn-xs k-dtree-toggle", ariaLabel: t("toggleBranches") }, arrow);
    const add = iconBtn("flat xs", "plus", t("addBelow"));
    const del = iconBtn("flat xs", "trash", t("removeBranch"));
    const li = el("li", { className: "k-dtree-node" },
      el("div", { className: captions ? "k-dtree-row k-dtree-row-cap" : "k-dtree-row" }, toggle, ...cells, el("span", { className: "k-dtree-actions" }, add, del)), kids);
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
      child.querySelector(".k-dtree-row input").focus();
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
    li.read = () => ({ ...n, ...Object.fromEntries(fields.map((f, i) => [f.key, inputs[i].value])), children: [...kids.children].map((k) => k.read()) });
    return li;
  }

  const addTop = btn("flat sm", "plus", t("addBranch"), { className: "k-dtree-add" });
  addTop.onclick = () => {
    const n = node({}, 0);
    list.append(n);
    n.querySelector(".k-dtree-row input").focus();
    changed();
  };
  root.append(addTop);
  root.setNodes = (next) => list.replaceChildren(...next.map((n) => node(n, 0)));
  Object.defineProperty(root, "value", { get: () => [...list.children].map((n) => n.read()), set: (next) => root.setNodes(next || []) });
  root.setNodes(nodes);
  return root;
}
