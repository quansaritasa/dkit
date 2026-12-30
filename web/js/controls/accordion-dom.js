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
// onClick: a summary click that would close a panel only for settle to reopen it (the lone panel of a single +
// collapsible=false group) is cancelled first, so it never closes and reopens (that replayed the open animation).
export function onClick(e) {
  const s = e.target instanceof Element ? e.target.closest("summary") : null;
  const d = s?.parentElement;
  if (!d?.matches("details.k-accordion[open]") || s !== d.querySelector(":scope > summary")) return;
  const g = d.closest(".k-accordion-group");
  if (!g || g.dataset.mode !== "single" || g.dataset.collapsible !== "false") return;
  const list = panels(g), n = list.indexOf(d);
  if (settle(list.map((p) => p.open), n, false, true, false)[n]) e.preventDefault();
}
