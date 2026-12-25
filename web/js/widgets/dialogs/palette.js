// palette.js — command palette: a centered k-dialog.k-palette with a search input and a keyboard list.
// await palette({ items: [{ id, label, group, hint, icon, run }] | () => items, placeholder, recent: true }) -> chosen item | null
// Arrows move, Enter runs, Esc closes. Recent ids live in kit.store. mod+k reopens the last palette that was opened.
import { closeOutside, el, icon } from "../../base/dom.js";
import { store } from "../../base/store.js";
import { register } from "../../services/shortcuts.js";
import { t } from "../../base/text.js";

const KEY = "kit-palette-recent";
let open = false, last = null;

// Returns code-point match positions for a substring first, else an in-order subsequence; null when no match.
function match(text, q) {
  const tc = [...text.toLowerCase()], qc = [...q];
  for (let i = 0; i <= tc.length - qc.length; i++) {
    let ok = true;
    for (let j = 0; j < qc.length; j++) if (tc[i + j] !== qc[j]) { ok = false; break; }
    if (ok) return { score: i, at: Array.from({ length: qc.length }, (_, n) => i + n) };
  }
  const at = [];
  let p = 0;
  for (const c of qc) {
    while (p < tc.length && tc[p] !== c) p++;
    if (p >= tc.length) return null;
    at.push(p++);
  }
  return { score: 100 + at[at.length - 1] - at[0], at };
}
function mark(text, at) {
  const out = document.createDocumentFragment(), set = new Set(at || []);
  let run = "", on = false;
  const flush = () => { if (run) out.append(on ? el("mark", { className: "k-palette-mark", textContent: run }) : document.createTextNode(run)); run = ""; };
  [...text].forEach((c, i) => { if (set.has(i) !== on) { flush(); on = !on; } run += c; });
  flush();
  return out;
}
function filter(items, q, recent) {
  q = q.trim().toLowerCase();
  if (!q) {
    if (!recent.length) return items.map((item) => ({ item }));
    const ids = recent.map((id) => items.find((x) => x.id === id)).filter(Boolean);
    return [...ids.map((item) => ({ item, group: t("recent") })), ...items.filter((x) => !ids.includes(x)).map((item) => ({ item }))];
  }
  const out = [];
  for (const item of items) {
    const a = match(item.label || "", q), g = item.group ? match(item.group, q) : null;
    if (a || g) out.push({ item, at: a && a.at, score: a ? a.score : 200 + g.score });
  }
  return out.sort((x, y) => x.score - y.score);
}

export function palette({ items = [], placeholder = t("command"), recent = true } = {}) {
  if (open) return Promise.resolve(null);
  open = true;
  return new Promise((resolve) => {
    const prev = document.activeElement;
    let d = null;
    try {
      const all = (typeof items === "function" ? items() : items) || [];
      d = el("dialog", { className: "k-dialog k-palette", ariaLabel: placeholder });
    const listId = "k-palette-list";
    const input = el("input", { className: "k-input k-palette-input", type: "text", placeholder, ariaLabel: placeholder, spellcheck: false, autocomplete: "off", attrs: { role: "combobox", "aria-expanded": "true", "aria-controls": listId, "aria-autocomplete": "list" } });
    const list = el("div", { id: listId, className: "k-palette-list", role: "listbox" });
    let rows = [], idx = 0, done = false;
    const close = (v) => {
      if (done) return;
      done = true; open = false;
      d.close(); d.remove();
      if (prev && prev.isConnected && prev.focus) prev.focus({ preventScroll: true });
      resolve(v);
      if (v) {
        if (recent && v.id != null) store.set(KEY, [v.id, ...store.get(KEY, []).filter((x) => x !== v.id)].slice(0, 5));
        if (typeof v.run === "function") v.run(v);
      }
    };
    const setActive = (n) => {
      const nodes = list.querySelectorAll(".k-menu-item");
      if (!nodes.length) { input.removeAttribute("aria-activedescendant"); return; }
      idx = (n + nodes.length) % nodes.length;
      nodes.forEach((x, i) => {
        const on = i === idx;
        x.setAttribute("aria-selected", String(on));
        if (on) { x.setAttribute("data-active", ""); x.scrollIntoView({ block: "nearest" }); } else x.removeAttribute("data-active");
      });
      input.setAttribute("aria-activedescendant", nodes[idx].id);
    };
    const render = () => {
      rows = filter(all, input.value, recent ? store.get(KEY, []) : []);
      list.replaceChildren();
      if (!rows.length) list.append(el("div", { className: "k-menu-empty", textContent: t("noMatch") }));
      let g;
      rows.forEach((r, i) => {
        const grp = r.group || r.item.group || "";
        if (grp !== g) { g = grp; if (g) list.append(el("div", { className: "k-menu-title", textContent: g })); }
        const b = el("button", { className: "k-menu-item", type: "button", id: "k-palette-" + i, role: "option" });
        if (r.item.icon) b.append(icon(r.item.icon));
        b.append(el("span", { className: "k-palette-label" }, mark(r.item.label || "", r.at)));
        if (r.item.hint) b.append(el("span", { className: "k-menu-hint", textContent: r.item.hint }));
        b.onclick = () => close(r.item);
        b.onmousemove = () => { if (idx !== i) setActive(i); };
        list.append(b);
      });
      setActive(0);
    };
    input.oninput = render;
    d.onkeydown = (e) => {
      if (e.key === "ArrowDown") { e.preventDefault(); setActive(idx + 1); }
      else if (e.key === "ArrowUp") { e.preventDefault(); setActive(idx - 1); }
      else if (e.key === "Enter" && rows[idx] && !e.isComposing) { e.preventDefault(); close(rows[idx].item); }
    };
    d.oncancel = (e) => { e.preventDefault(); close(null); };
    closeOutside(d, () => close(null));
    d.append(input, list);
    document.body.append(d);
    d.showModal();
    render();
    last = { items, placeholder, recent };
    input.focus();
    } catch (e) {
      open = false;
      if (d) { try { d.close(); } catch { /* ignore */ } d.remove(); }
      throw e;
    }
  });
}

register({ keys: "mod+k", label: () => t("openPalette"), group: "General", allowInInput: true, when: () => !!last && !open, run: () => palette(last) });
