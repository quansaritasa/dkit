// Gallery demo: kit.tabbar — a top strip and a left rail in one group. Drag a tab along a bar or across to the other.
import * as kit from "/kit/kit.js";

const { el } = kit;

export function tabbarDemo() {
  const model = {
    strip: [{ id: "fav", label: "Favorites", icon: "star", pinned: true, badge: 4, tip: "Pinned: cannot be closed" },
      { id: "notes", label: "notes", icon: "folder", closable: true }, { id: "site", label: "website", icon: "folder", closable: true, dirty: true }],
    rail: [{ id: "docs", label: "docs", icon: "folder", closable: true }, { id: "photos", label: "photos", icon: "folder", closable: true }],
  };
  let active = "notes";
  const paint = () => { strip.set(model.strip, active); rail.set(model.rail, active); };
  const opts = {
    group: "demo-tabs",
    onSelect: (id) => { active = id; paint(); },
    onClose: (id) => { for (const k in model) model[k] = model[k].filter((x) => x.id !== id); paint(); },
    onMove: ({ id, bar, order }) => {
      const it = [...model.strip, ...model.rail].find((x) => x.id === id);
      for (const k in model) model[k] = model[k].filter((x) => x.id !== id);
      model[bar] = order.map((x) => (x === id ? it : model[bar].find((y) => y.id === x)));
      paint();
    },
    onContext: (e, id) => kit.toast("Menu for " + id),
  };
  const stripEl = el("div", { id: "demo-tabbar-strip", ariaLabel: "Open folders" });
  const railEl = el("div", { id: "demo-tabbar-rail", ariaLabel: "Folders on the rail", style: "width:11rem;height:9rem" });
  const strip = kit.tabbar(stripEl, { ...opts, name: "strip" });
  const rail = kit.tabbar(railEl, { ...opts, name: "rail", vertical: true });
  paint();
  return el("div", { className: "k-stack k-gap-2" }, stripEl, el("div", { className: "k-row k-gap-2" }, railEl, el("div", { className: "k-card k-pad k-grow", textContent: "Document" })));
}
