// Gallery: kit.tiles demo. Three starting panes, buttons that split or close the focused pane, and the layout JSON the app would save.
import * as kit from "/kit/kit.js";

const { el, btn } = kit;

export function tilesDemo() {
  const host = el("div", { id: "demo-tiles", style: "height:16rem" });
  const json = el("pre", { className: "k-log", style: "margin:0" });
  let n = 0, current = "a";
  const fill = (id) => {
    const pane = t.pane(id);
    if (!pane || pane.dataset.filled) return;
    pane.dataset.filled = "1";
    pane.append(el("div", { className: "k-card k-pad", style: "min-height:100%", textContent: "Pane " + id, onclick: () => { current = id; show(); } }));
  };
  const show = () => { json.textContent = "current: " + current + "\n" + JSON.stringify(t.layout()); };
  const sync = () => { host.querySelectorAll("[data-tile-id]").forEach((p) => fill(p.dataset.tileId)); show(); };
  const t = kit.tiles(host, { layout: { dir: "row", sizes: [1, 1], children: [{ id: "a" }, { dir: "col", children: [{ id: "b" }, { id: "c" }] }] }, onChange: sync });
  const add = (side) => () => { const id = "p" + ++n; if (t.split(current, side, id)) current = id; sync(); };
  const close = () => { if (t.close(current)) current = host.querySelector("[data-tile-id]").dataset.tileId; sync(); };
  sync();
  return el("div", { className: "k-stack" },
    el("div", { className: "k-row k-wrap k-gap-2" }, btn("sm soft", "plus", "Split right", { onclick: add("right") }), btn("sm soft", "plus", "Split down", { onclick: add("down") }),
      btn("sm soft danger", "x", "Close pane", { onclick: close }), el("span", { className: "k-muted", textContent: "Click a pane to pick it; drag a line or use ←/→/↑/↓ on a focused line to resize." })),
    host, json);
}
