// accordion-dom.js — wires <details class="k-accordion"> inside .k-accordion-group[data-mode][data-collapsible].
import { settle } from "./accordion.js";

const panels = (g) => [...g.querySelectorAll(".k-accordion")].filter((d) => d.closest(".k-accordion-group") === g);
export function syncAria(d) {
  d.querySelector(":scope > summary")?.setAttribute("aria-expanded", String(d.open));
}
export function onToggle(e) {
  const d = e.target;
  if (!(d instanceof Element) || !d.matches("details.k-accordion")) return;
  syncAria(d);
  const g = d.closest(".k-accordion-group");
  if (!g) return;
  const list = panels(g), n = list.indexOf(d);
  const next = settle(list.map((p) => p.open), n, d.open, g.dataset.mode === "single", g.dataset.collapsible !== "false");
  list.forEach((p, i) => { if (p.open !== next[i]) p.open = next[i]; });
}
