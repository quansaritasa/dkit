// filter.js — filter panel: rows of toggle pills, selected ones mirrored as removable chips in the footer.
import { el, fire, icon } from "../base/dom.js";
import { t } from "../base/text.js";

// filter({ groups: [{ id, label, icon, options: [{ label, value, color? }] | string[], collapse }], value: { id: [values] }, onChange, onDone }) -> <div class="k-filter">
// icon = kit icon name before the row label, as in kit.settings. collapse = pills shown before a dashed "+N more" pill. The element has .value ({ id: [values] }, empty groups omitted) and fires "change" and "done" with that value in detail.
export function filter({ groups = [], value = {}, onChange, onDone, className = "" } = {}) {
  const gs = groups.map((g) => ({ ...g, options: g.options.map((o) => (typeof o === "object" ? o : { label: String(o), value: o })) }));
  const cur = Object.fromEntries(gs.map((g) => [g.id, [...(value[g.id] || [])]]));
  const open = new Set();
  const root = el("div", { className: "k-filter " + className });
  const body = el("div", { className: "k-filter-body" });
  const chips = el("div", { className: "k-filter-chips" });
  const clear = el("button", { type: "button", className: "k-btn k-btn-sm k-btn-flat", textContent: t("clearAll") });
  const done = el("button", { type: "button", className: "k-btn k-btn-sm k-btn-primary", textContent: t("done") });
  root.append(body, el("div", { className: "k-filter-foot" }, chips, clear, done));

  const snapshot = () => Object.fromEntries(Object.entries(cur).filter(([, v]) => v.length).map(([k, v]) => [k, [...v]]));
  const set = (id, v) => {
    cur[id] = v;
    paint();
    fire(root, "change", snapshot());
    onChange && onChange(snapshot());
  };
  const toggle = (g, o, fromChip = false) => {
    set(g.id, cur[g.id].includes(o.value) ? cur[g.id].filter((c) => c !== o.value) : [...cur[g.id], o.value]);
    const target = fromChip
      ? (chips.querySelector(".k-chip-remove") || body.querySelector(`[data-fg="${CSS.escape(g.id)}"][data-fv="${CSS.escape(String(o.value))}"]`))
      : body.querySelector(`[data-fg="${CSS.escape(g.id)}"][data-fv="${CSS.escape(String(o.value))}"]`);
    if (target) target.focus({ preventScroll: true });
  };

  const pill = (g, o) => {
    const on = cur[g.id].includes(o.value);
    const b = el("button", { type: "button", className: "k-btn k-btn-sm k-btn-round k-filter-pill", ariaPressed: String(on), attrs: { "data-fg": g.id, "data-fv": String(o.value) } }, o.color && dot(o.color), o.label);
    b.onclick = () => toggle(g, o, false);
    return b;
  };
  const row = (g) => {
    const limit = g.collapse && !open.has(g.id) ? g.collapse : g.options.length;
    const pills = g.options.map((o, i) => (i < limit || cur[g.id].includes(o.value) ? pill(g, o) : null)).filter(Boolean);
    const hidden = g.options.length - pills.length;
    if (hidden > 0) {
      const more = el("button", { type: "button", className: "k-btn k-btn-sm k-btn-round k-filter-more", textContent: t("more", { n: hidden }) });
      more.onclick = () => { open.add(g.id); paint(); };
      pills.push(more);
    }
    return el("div", { className: "k-filter-row" }, el("div", { className: "k-filter-label" }, g.icon && icon(g.icon), el("span", { textContent: g.label })), el("div", { className: "k-filter-pills" }, pills));
  };
  const chip = (g, o) => {
    const x = el("button", { type: "button", className: "k-chip-remove", textContent: "×", ariaLabel: t("remove", { name: o.label }) });
    x.onclick = () => toggle(g, o, true);
    return el("span", { className: "k-chip" }, o.color && dot(o.color), o.label, x);
  };
  const dot = (c) => { const d = el("span", { className: "k-dot k-filter-dot" }); d.style.backgroundColor = c; return d; };
  const paint = () => {
    body.replaceChildren(...gs.map(row));
    const sel = gs.flatMap((g) => g.options.filter((o) => cur[g.id].includes(o.value)).map((o) => chip(g, o)));
    chips.replaceChildren(...sel);
    clear.disabled = !sel.length;
  };
  clear.onclick = () => { for (const g of gs) cur[g.id] = []; paint(); fire(root, "change", {}); onChange && onChange({}); };
  done.onclick = () => { fire(root, "done", snapshot()); onDone && onDone(snapshot()); };
  Object.defineProperty(root, "value", {
    get: snapshot,
    set: (v) => { for (const g of gs) cur[g.id] = [...((v || {})[g.id] || [])]; paint(); },
  });
  paint();
  return root;
}
