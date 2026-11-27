// controls.js — behaviour for controls that need JS: menu / dropdown / context menu, combobox, popover,
// drawer, tabs, sortable table, table builder, pagination, rating, avatar; plus delegated effects
// (ripple, toggle buttons, swap, segmented, range fill, file drop). Everything is keyboard accessible.
import { el, icon, mods, btn } from "./core.js";

// ---------- Floating placement ----------
function place(node, anchorRect, align = "start", gap = 6) {
  const vw = innerWidth, vh = innerHeight, r = node.getBoundingClientRect();
  let x = align === "end" ? anchorRect.right - r.width : anchorRect.left;
  let y = anchorRect.bottom + gap;
  if (y + r.height > vh - 8 && anchorRect.top - gap - r.height > 8) y = anchorRect.top - gap - r.height; // flip up
  x = Math.max(8, Math.min(x, vw - r.width - 8));
  y = Math.max(8, Math.min(y, vh - r.height - 8));
  node.style.left = x + "px";
  node.style.top = y + "px";
}

// closeOn: closes a floating node on outside pointerdown, Escape, resize, and outer scroll. Returns the cleanup fn.
function closeOn(node, anchor, close) {
  const down = (e) => { if (!node.contains(e.target) && !(anchor && anchor.contains && anchor.contains(e.target))) close(null); };
  const key = (e) => { if (e.key === "Escape") { e.preventDefault(); close(null); } };
  const away = (e) => { if (!node.contains(e.target)) close(null); };
  setTimeout(() => document.addEventListener("pointerdown", down, true));
  document.addEventListener("keydown", key, true);
  addEventListener("resize", away);
  document.addEventListener("scroll", away, true);
  return () => {
    document.removeEventListener("pointerdown", down, true);
    document.removeEventListener("keydown", key, true);
    removeEventListener("resize", away);
    document.removeEventListener("scroll", away, true);
  };
}

// ---------- Menu ----------
// menu(anchor | {x, y}, items, opts) -> Promise<value | null>
// items: { label, value, icon, hint, danger, disabled, checked } | { sep: true } | { title: "Group" }
// opts: { align: "start" | "end", search: bool, keepOpen: bool, onPick(value, item) }
let openMenu = null;
export function menu(anchor, items, opts = {}) {
  if (openMenu) openMenu(null);
  return new Promise((resolve) => {
    const isPoint = anchor && typeof anchor.x === "number" && !anchor.getBoundingClientRect;
    const rect = isPoint ? new DOMRect(anchor.x, anchor.y, 0, 0) : anchor.getBoundingClientRect();
    const box = el("div", { className: "k-menu", role: "menu", tabIndex: -1 });
    let query = "";
    const search = opts.search ? el("input", { className: "k-input k-input-sm k-menu-search", type: "search", placeholder: "Search…", ariaLabel: "Search" }) : null;
    const list = el("div");
    const render = () => {
      const q = query.toLowerCase();
      const shown = items.filter((it) => it.sep || it.title || !q || String(it.label).toLowerCase().includes(q));
      list.replaceChildren(...shown.map((it) => {
        if (it.sep) return q ? null : el("div", { className: "k-menu-sep", role: "separator" });
        if (it.title) return q ? null : el("div", { className: "k-menu-title", textContent: it.title });
        const b = el("button", { type: "button", className: mods("k-menu-item", it.danger ? "danger" : ""), role: it.checked != null ? "menuitemcheckbox" : "menuitem", tabIndex: -1 },
          it.icon ? icon(it.icon) : null, el("span", { className: "k-grow k-truncate", textContent: it.label }), it.hint ? el("span", { className: "k-menu-hint", textContent: it.hint }) : null);
        if (it.checked != null) b.setAttribute("aria-checked", String(!!it.checked));
        if (it.disabled) b.setAttribute("aria-disabled", "true");
        b.onclick = () => pick(it, b);
        b.onpointermove = () => activate(b);
        return b;
      }).filter(Boolean));
      if (!list.querySelector(".k-menu-item")) list.append(el("div", { className: "k-menu-empty", textContent: "No match" }));
    };
    const itemsEls = () => [...list.querySelectorAll(".k-menu-item:not([aria-disabled='true'])")];
    const activate = (b) => { list.querySelectorAll("[data-active]").forEach((x) => x.removeAttribute("data-active")); if (b) { b.setAttribute("data-active", ""); b.scrollIntoView({ block: "nearest" }); } };
    const move = (d) => { const xs = itemsEls(); if (!xs.length) return; const i = xs.indexOf(list.querySelector("[data-active]")); activate(xs[(i + d + xs.length) % xs.length]); };
    const pick = (it, b) => {
      if (it.disabled) return;
      if (opts.keepOpen) {
        it.checked = !it.checked;
        b.setAttribute("aria-checked", String(it.checked));
        opts.onPick && opts.onPick(it.value, it);
        return;
      }
      opts.onPick && opts.onPick(it.value, it);
      close(it.value);
    };
    let cleanup = () => {};
    const close = (v) => {
      if (!box.isConnected) return;
      cleanup();
      box.remove();
      openMenu = null;
      if (!isPoint && anchor.setAttribute) { anchor.setAttribute("aria-expanded", "false"); anchor.focus({ preventScroll: true }); }
      resolve(v);
    };
    box.onkeydown = (e) => {
      if (e.key === "ArrowDown") { e.preventDefault(); move(1); }
      else if (e.key === "ArrowUp") { e.preventDefault(); move(-1); }
      else if (e.key === "Home" || e.key === "End") { e.preventDefault(); const xs = itemsEls(); activate(e.key === "Home" ? xs[0] : xs[xs.length - 1]); }
      else if (e.key === "Enter" || (e.key === " " && document.activeElement !== search)) { const a = list.querySelector("[data-active]"); if (a) { e.preventDefault(); a.click(); } }
      else if (e.key === "Tab") close(null);
      else if (!search && e.key.length === 1) { const xs = itemsEls(); const hit = xs.find((x) => x.textContent.trim().toLowerCase().startsWith(e.key.toLowerCase())); if (hit) activate(hit); }
    };
    if (search) { search.oninput = () => { query = search.value; render(); move(1); }; box.append(search); }
    box.append(list);
    render();
    document.body.append(box);
    place(box, rect, opts.align);
    if (!isPoint && anchor.setAttribute) { anchor.setAttribute("aria-haspopup", "menu"); anchor.setAttribute("aria-expanded", "true"); }
    cleanup = closeOn(box, isPoint ? null : anchor, close);
    openMenu = close;
    (search || box).focus({ preventScroll: true });
    if (!search) move(1);
  });
}

// dropdown(button, items | () => items, onSelect, opts): opens a menu under the button on click / ArrowDown.
export function dropdown(button, items, onSelect, opts = {}) {
  const open = async () => {
    const v = await menu(button, typeof items === "function" ? items() : items, opts);
    if (v != null && onSelect) onSelect(v);
  };
  button.addEventListener("click", open);
  button.addEventListener("keydown", (e) => { if (e.key === "ArrowDown") { e.preventDefault(); open(); } });
  return button;
}

// contextMenu(target, items | (event) => items, onSelect): right-click menu at the pointer.
export function contextMenu(target, items, onSelect) {
  target.addEventListener("contextmenu", async (e) => {
    e.preventDefault();
    const v = await menu({ x: e.clientX, y: e.clientY }, typeof items === "function" ? items(e) : items);
    if (v != null && onSelect) onSelect(v, e);
  });
  return target;
}

// ---------- Popover ----------
// popover(anchor, content, opts) -> close(). Any content (forms, pickers) anchored to an element.
export function popover(anchor, content, opts = {}) {
  const box = el("div", { className: "k-popover", role: "dialog", tabIndex: -1 }, content);
  document.body.append(box);
  place(box, anchor.getBoundingClientRect(), opts.align);
  let cleanup = () => {};
  const close = () => { cleanup(); box.remove(); opts.onClose && opts.onClose(); };
  cleanup = closeOn(box, anchor, close);
  (box.querySelector("input, button, select, textarea") || box).focus({ preventScroll: true });
  return close;
}

// ---------- Combobox: searchable, optionally multi-select dropdown ----------
// combobox({ options: [{ label, value }] | string[], value, multiple, search, placeholder, onChange }) -> <button>
// The returned element has .value (value or array) and fires "change".
export function combobox({ options = [], value = null, multiple = false, search = true, placeholder = "Select…", onChange, className = "" } = {}) {
  const opts = options.map((o) => (typeof o === "object" ? o : { label: String(o), value: o }));
  let current = multiple ? [...(value || [])] : value;
  const trigger = el("button", { type: "button", className: "k-select k-combobox " + className, attrs: { "aria-haspopup": "listbox" } });
  const labelOf = (v) => (opts.find((o) => o.value === v) || { label: String(v) }).label;
  const paint = () => {
    const vals = multiple ? current : current == null ? [] : [current];
    if (!vals.length) return trigger.replaceChildren(el("span", { className: "k-combobox-placeholder", textContent: placeholder }));
    if (!multiple) return trigger.replaceChildren(el("span", { className: "k-truncate", textContent: labelOf(current) }));
    trigger.replaceChildren(...vals.map((v) => {
      const x = el("span", { className: "k-chip-remove", textContent: "×", role: "button", ariaLabel: "Remove " + labelOf(v) });
      x.onclick = (e) => { e.stopPropagation(); set(current.filter((c) => c !== v)); };
      return el("span", { className: "k-chip" }, labelOf(v), x);
    }));
  };
  const set = (v) => { current = v; paint(); trigger.dispatchEvent(new Event("change", { bubbles: true })); onChange && onChange(current); };
  Object.defineProperty(trigger, "value", { get: () => current, set: (v) => { current = v; paint(); } });
  trigger.onclick = async () => {
    const items = opts.map((o) => ({ ...o, checked: multiple ? current.includes(o.value) : o.value === current }));
    if (multiple) {
      await menu(trigger, items, { search, keepOpen: true, onPick: (v, it) => set(it.checked ? [...current, v] : current.filter((c) => c !== v)) });
    } else {
      const v = await menu(trigger, items, { search });
      if (v != null) set(v);
    }
  };
  paint();
  return trigger;
}

// ---------- Drawer ----------
// drawer({ title, body, side: "left" | "right", width }) -> { el, close }
export function drawer({ title = "", body = "", side = "left", width } = {}) {
  const closeBtn = btn("flat square sm", "x", null, { ariaLabel: "Close" });
  const panel = el("aside", { className: "k-drawer-panel", role: "dialog", ariaModal: "true", tabIndex: -1 },
    el("div", { className: "k-row k-between", style: "margin-bottom:12px" }, el("div", { className: "k-h3", textContent: title }), closeBtn), body);
  const root = el("div", { className: mods("k-drawer", side === "right" ? "right" : "") }, panel);
  if (width) root.style.setProperty("--k-drawer-w", width);
  document.body.append(root);
  const prev = document.activeElement;
  const key = (e) => { if (e.key === "Escape") close(); };
  const close = () => {
    root.removeAttribute("open");
    document.removeEventListener("keydown", key);
    setTimeout(() => root.remove(), 250);
    prev && prev.focus && prev.focus();
  };
  root.onclick = (e) => { if (e.target === root) close(); };
  closeBtn.onclick = close;
  document.addEventListener("keydown", key);
  requestAnimationFrame(() => { root.setAttribute("open", ""); panel.focus(); });
  return { el: root, close };
}

// ---------- Table builder ----------
// table(columns, rows, { variants: "striped hover compact sticky", sortable: true, onRow(row, tr) })
// columns: [{ key, label, num: bool, format(value, row) -> string | Node }]
export function table(columns, rows, opts = {}) {
  const head = el("tr", {}, ...columns.map((c) => el("th", { className: c.num ? "k-num" : "", textContent: c.label, attrs: opts.sortable ? { "aria-sort": "none", tabindex: "0" } : null })));
  const body = el("tbody", {}, ...rows.map((r) => {
    const tr = el("tr", {}, ...columns.map((c) => {
      const v = r[c.key];
      const out = c.format ? c.format(v, r) : v;
      const td = el("td", { className: c.num ? "k-num" : "" }, out instanceof Node ? out : String(out ?? ""));
      if (typeof v === "number") td.dataset.sortValue = v;
      return td;
    }));
    if (opts.onRow) { tr.style.cursor = "pointer"; tr.onclick = () => opts.onRow(r, tr); }
    return tr;
  }));
  return el("div", { className: "k-table-wrap" }, el("table", { className: mods("k-table", opts.variants || "hover") }, el("thead", {}, head), body));
}

function sortBy(th) {
  const tableEl = th.closest("table"), tbody = tableEl.tBodies[0];
  if (!tbody) return;
  const col = [...th.parentNode.children].indexOf(th);
  const dir = th.getAttribute("aria-sort") === "ascending" ? "descending" : "ascending";
  th.parentNode.querySelectorAll("th[aria-sort]").forEach((x) => x.setAttribute("aria-sort", "none"));
  th.setAttribute("aria-sort", dir);
  const val = (tr) => { const td = tr.children[col]; const raw = td.dataset.sortValue ?? td.textContent.trim(); const n = Number(raw); return raw !== "" && !isNaN(n) ? n : raw.toLowerCase(); };
  const rows = [...tbody.rows].sort((a, b) => { const x = val(a), y = val(b); return (x < y ? -1 : x > y ? 1 : 0) * (dir === "ascending" ? 1 : -1); });
  tbody.append(...rows);
}

// ---------- Pagination ----------
// pagination({ pages, page, onChange }) -> <nav>. Shows first, last, current ±1 and gaps.
export function pagination({ pages, page = 1, onChange } = {}) {
  const nav = el("nav", { className: "k-pagination", ariaLabel: "Pagination" });
  const draw = () => {
    const want = new Set([1, pages, page - 1, page, page + 1].filter((p) => p >= 1 && p <= pages));
    const list = [...want].sort((a, b) => a - b);
    const kids = [btn("sm", "chevronLeft", null, { ariaLabel: "Previous", disabled: page <= 1, onclick: () => go(page - 1) })];
    list.forEach((p, i) => {
      if (i && p - list[i - 1] > 1) kids.push(el("span", { className: "k-faint", textContent: "…", style: "align-self:center" }));
      const b = btn("sm", null, String(p), { onclick: () => go(p) });
      if (p === page) b.setAttribute("aria-current", "page");
      kids.push(b);
    });
    kids.push(btn("sm", "chevronRight", null, { ariaLabel: "Next", disabled: page >= pages, onclick: () => go(page + 1) }));
    nav.replaceChildren(...kids);
  };
  const go = (p) => { page = p; draw(); onChange && onChange(p); };
  draw();
  return nav;
}

// ---------- Rating ----------
// rating({ name, max: 5, value, size: "sm" | "lg", onChange }) -> <div class="k-rating"> with .value
export function rating({ name = "r" + Math.random().toString(36).slice(2, 7), max = 5, value = 0, size = "", onChange } = {}) {
  const box = el("div", { className: mods("k-rating", size), role: "radiogroup" });
  for (let i = 1; i <= max; i++) {
    const r = el("input", { type: "radio", name, className: "k-rating-star", value: String(i), ariaLabel: i + " of " + max, checked: i === value });
    r.onchange = () => onChange && onChange(i);
    box.append(r);
  }
  Object.defineProperty(box, "value", { get: () => Number((box.querySelector(":checked") || {}).value || 0) });
  return box;
}

// ---------- Avatar ----------
// avatar({ name, src, size: "sm" | "lg" | "xl", presence: "online" | "busy" | "away" | "offline", square })
export function avatar({ name = "", src = "", size = "", presence = "", square = false } = {}) {
  const initials = name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join("");
  const a = el("span", { className: mods("k-avatar", size + (square ? " square" : "")), title: name, attrs: presence ? { "data-presence": presence } : null },
    src ? el("img", { src, alt: name }) : initials || "?");
  return a;
}

// ---------- Delegated behaviour (installed once) ----------
function rangeFill(r) {
  const min = Number(r.min || 0), max = Number(r.max || 100), v = Number(r.value);
  r.style.setProperty("--k-range-pct", ((v - min) / (max - min || 1)) * 100 + "%");
}
function ripple(e) {
  const t = e.target.closest(".k-btn, .k-fx-ripple, .k-menu-item, .k-seg-item, .k-tab");
  if (!t || t.disabled || getComputedStyle(t).getPropertyValue("--k-fx-ripple").trim() !== "1") return;
  const r = t.getBoundingClientRect(), size = Math.max(r.width, r.height);
  if (getComputedStyle(t).position === "static") t.style.position = "relative";
  t.style.overflow = "hidden";
  const s = el("span", { className: "k-ripple" });
  Object.assign(s.style, { width: size + "px", height: size + "px", left: e.clientX - r.left - size / 2 + "px", top: e.clientY - r.top - size / 2 + "px" });
  t.append(s);
  s.addEventListener("animationend", () => s.remove());
}
function selectTab(tab, focus) {
  const list = tab.closest(".k-tabs");
  list.querySelectorAll(".k-tab").forEach((t) => {
    const on = t === tab;
    t.setAttribute("aria-selected", String(on));
    t.tabIndex = on ? 0 : -1;
    const id = t.getAttribute("aria-controls");
    if (id && document.getElementById(id)) document.getElementById(id).hidden = !on;
  });
  if (focus) tab.focus();
  list.dispatchEvent(new CustomEvent("change", { detail: tab.dataset.value ?? tab.textContent.trim() }));
}

let installed = false;
export function install(root = document) {
  if (installed) return;
  installed = true;
  root.addEventListener("pointerdown", ripple);
  root.addEventListener("click", (e) => {
    const toggle = e.target.closest(".k-btn-toggle, .k-swap");
    if (toggle && !toggle.disabled) {
      toggle.setAttribute("aria-pressed", String(toggle.getAttribute("aria-pressed") !== "true"));
      toggle.dispatchEvent(new Event("change", { bubbles: true }));
    }
    const seg = e.target.closest(".k-seg-item");
    if (seg && !seg.disabled) {
      const group = seg.closest(".k-seg");
      group.querySelectorAll(".k-seg-item").forEach((x) => x.setAttribute("aria-pressed", String(x === seg)));
      group.dispatchEvent(new CustomEvent("change", { detail: seg.dataset.value ?? seg.textContent.trim() }));
    }
    const tab = e.target.closest(".k-tabs .k-tab");
    if (tab && tab.closest(".k-tabs").dataset.manual === undefined) selectTab(tab);
    const th = e.target.closest(".k-table th[aria-sort]");
    if (th) sortBy(th);
  });
  root.addEventListener("keydown", (e) => {
    const tab = e.target.closest && e.target.closest(".k-tabs .k-tab");
    if (tab && (e.key === "ArrowRight" || e.key === "ArrowLeft")) {
      const tabs = [...tab.closest(".k-tabs").querySelectorAll(".k-tab")];
      selectTab(tabs[(tabs.indexOf(tab) + (e.key === "ArrowRight" ? 1 : -1) + tabs.length) % tabs.length], true);
    }
    const th = e.target.closest && e.target.closest(".k-table th[aria-sort]");
    if (th && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); sortBy(th); }
  });
  root.addEventListener("input", (e) => { if (e.target.classList && e.target.classList.contains("k-range")) rangeFill(e.target); });
  root.addEventListener("dragover", (e) => { const f = e.target.closest && e.target.closest(".k-file"); if (f) f.classList.add("k-file-over"); });
  root.addEventListener("dragleave", (e) => { const f = e.target.closest && e.target.closest(".k-file"); if (f) f.classList.remove("k-file-over"); });
  root.addEventListener("drop", (e) => { const f = e.target.closest && e.target.closest(".k-file"); if (f) f.classList.remove("k-file-over"); });
  const scan = (node) => { if (node.querySelectorAll) node.querySelectorAll(".k-range").forEach(rangeFill); if (node.classList && node.classList.contains("k-range")) rangeFill(node); };
  scan(document);
  new MutationObserver((ms) => ms.forEach((m) => m.addedNodes.forEach(scan))).observe(document.documentElement, { childList: true, subtree: true });
}
install();
