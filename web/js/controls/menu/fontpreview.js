// fontpreview.js — the side panel a k-font-select menu shows for the active row: the font's name over a few lines of
// sample text, drawn in that font. It sits right of the menu, or left when the right has no room, level with the row.
import { el } from "../../base/dom.js";
import { t } from "../../base/text.js";

const topLayer = typeof HTMLElement !== "undefined" && !!HTMLElement.prototype.showPopover;

// fontPreview(select) -> { show(item, row), close() }. A row with no font (a "default" option) hides the panel.
export function fontPreview(select) {
  let panel = null;
  const sample = () => select.dataset.sample || t("fontSample");
  const build = () => {
    panel = el("div", { className: "k-menu-preview", ariaHidden: "true", attrs: { popover: topLayer ? "manual" : null } },
      el("div", { className: "k-menu-preview-name" }), el("div", { className: "k-menu-preview-text" }));
    ((select.closest && select.closest("dialog")) || document.body).append(panel);
    if (topLayer) panel.showPopover();
  };
  const place = (row) => {
    const box = row.closest(".k-menu").getBoundingClientRect(), r = row.getBoundingClientRect();
    const w = panel.offsetWidth, h = panel.offsetHeight, vw = innerWidth, vh = innerHeight, gap = 6;
    const right = box.right + gap + w <= vw - 8 || box.left - gap - w < 8;
    panel.style.left = Math.max(8, right ? box.right + gap : box.left - gap - w) + "px";
    panel.style.top = Math.max(8, Math.min(r.top, vh - h - 8)) + "px";
    panel.dataset.side = right ? "right" : "left";
  };
  return {
    show(item, row) {
      if (!item || !item.font || !row) { if (panel) panel.hidden = true; return; }
      if (!panel) build();
      panel.hidden = false;
      panel.style.fontFamily = item.font;
      panel.firstChild.textContent = item.label;
      panel.lastChild.textContent = sample();
      place(row);
    },
    close() { if (panel) panel.remove(); panel = null; },
  };
}
