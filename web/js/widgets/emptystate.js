// emptystate.js — kit.emptyState(target, opts): a centred "nothing here" block: symbol, title, detail, optional action.
// opts: { icon (icon name) | symbol (text, e.g. an emoji), title, detail, action: { label, icon, variant, onClick } }
import { el, icon, btn } from "../base/dom.js";

export function emptyState(target, opts = {}) {
  const host = typeof target === "string" ? document.querySelector(target) : target;
  if (!host) throw new Error("emptyState: target not found");
  const root = el("div", { className: "k-empty-state", attrs: { role: "status" } });
  if (opts.icon || opts.symbol) {
    const sym = el("div", { className: "k-empty-state-symbol", attrs: { "aria-hidden": "true" } });
    if (opts.icon) sym.append(icon(opts.icon)); else sym.textContent = opts.symbol;
    root.append(sym);
  }
  if (opts.title) root.append(el("div", { className: "k-empty-state-title", textContent: opts.title }));
  if (opts.detail) root.append(el("p", { className: "k-empty-state-detail", textContent: opts.detail }));
  const a = opts.action;
  if (a && a.label) {
    const b = btn(a.variant || "primary", a.icon, a.label, { className: "k-empty-state-action" });
    if (typeof a.onClick === "function") b.addEventListener("click", a.onClick);
    root.append(b);
  }
  host.append(root);
  return { el: root, destroy() { root.remove(); } };
}
