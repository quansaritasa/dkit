// render.js — draws a tiles tree into the root. Pane elements are created once per leaf id and moved, never recreated, so app content survives.
import { el } from "../../base/dom.js";
import { gripEl } from "./grip.js";

export function paneFor(panes, id) {
  if (!panes.has(id)) panes.set(id, el("div", { className: "k-tiles-pane", attrs: { "data-tile-id": id } }));
  return panes.get(id);
}

// Rebuilds the node elements around the kept panes, drops panes whose leaf is gone.
export function render(root, tree, panes, live) {
  for (const id of [...panes.keys()]) if (!live.includes(id)) panes.delete(id);
  const draw = (n, path, size) => {
    if (!n.children) { const p = paneFor(panes, n.id); p.style.setProperty("--k-tiles-size", size); return p; }
    const box = el("div", { className: "k-tiles-node", attrs: { "data-dir": n.dir } });
    box.style.setProperty("--k-tiles-size", size);
    n.children.forEach((c, i) => {
      if (i) box.append(gripEl(n.dir, path.join("."), i - 1));
      box.append(draw(c, [...path, i], n.sizes[i]));
    });
    return box;
  };
  const top = draw(tree, [], 1);
  root.replaceChildren(top);
}
