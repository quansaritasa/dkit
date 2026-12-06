// controls.js — behaviour for controls that need JS: menu / dropdown / context menu, combobox, popover,
// drawer, tabs, sortable table, table builder, pagination, rating, avatar; plus delegated effects
// (ripple, toggle buttons, swap, segmented, range fill, file drop). Everything is keyboard accessible.
import { el, icon, mods, btn } from "./core.js";
import { centerItem, installSegDrag } from "./segscroll.js";

// ---------- Floating placement ----------
function place(node, anchorRect, align = "start", gap = 6) {
  const vw = innerWidth, vh = innerHeight, r = node.getBoundingClientRect();
  const side = align === "side"; // submenu: beside the anchor row, flipped left when it would overflow
  let x = side ? (anchorRect.right + 2 + r.width > vw - 8 ? anchorRect.left - 2 - r.width : anchorRect.right + 2) : align === "end" ? anchorRect.right - r.width : anchorRect.left;
  let y = side ? anchorRect.top - 8 : anchorRect.bottom + gap;
  if (!side && y + r.height > vh - 8 && anchorRect.top - gap - r.height > 8) y = anchorRect.top - gap - r.height; // flip up
  x = Math.max(8, Math.min(x, vw - r.width - 8));
  y = Math.max(8, Math.min(y, vh - r.height - 8));
  node.style.left = x + "px";
  node.style.top = y + "px";
}

// closeOn: closes a floating node on outside pointerdown, Escape, resize, and outer scroll. Returns the cleanup fn.
function closeOn(node, anchor, close) {
  const down = (e) => { if (!node.contains(e.target) && !e.target.closest("[data-k-sub]") && !(anchor && anchor.contains && anchor.contains(e.target))) close(null, false); };
  const key = (e) => { if (e.key === "Escape") { e.preventDefault(); close(null, true); } };
  const away = (e) => { if (!node.contains(e.target) && !e.target.closest("[data-k-sub]")) close(null, false); };
  const tid = setTimeout(() => document.addEventListener("pointerdown", down, true));
  document.addEventListener("keydown", key, true);
  addEventListener("resize", away);
  document.addEventListener("scroll", away, true);
  return () => {
    clearTimeout(tid);
    document.removeEventListener("pointerdown", down, true);
    document.removeEventListener("keydown", key, true);
    removeEventListener("resize", away);
    document.removeEventListener("scroll", away, true);
  };
}

// ---------- Menu ----------
// menu(anchor | {x, y}, items, opts) -> Promise<value | null>
// items: { label, value, icon, hint, badge, more, feature, danger, disabled, checked }  (more: trailing chevron; feature: highlighted row) | { sep: true } | { title: "Group" }
// opts: { align: "start" | "end", search: bool, keepOpen: bool, onPick(value, item) }
// item.sub: [items] opens a second list beside the row (hover, click or ArrowRight; ArrowLeft goes back). Picking inside it resolves the whole menu.
let openMenu = null;
let openAnchor = null;
export function menu(anchor, items, opts = {}) {
  if (openMenu && !opts.nested) openMenu(null, false);
  return new Promise((resolve) => {
    const entries = items.map((it) => ({ ...it }));
    const isPoint = anchor && typeof anchor.x === "number" && !anchor.getBoundingClientRect;
    const rect = isPoint ? new DOMRect(anchor.x, anchor.y, 0, 0) : anchor.getBoundingClientRect();
    const box = el("div", { className: "k-menu", role: "menu", tabIndex: -1, attrs: { "data-k-sub": opts.nested } });
    let subFor = null, closeSub = () => {};
    const openSub = (it, b) => {
      if (subFor === b) return;
      closeSub();
      subFor = b;
      menu(b, it.sub, { align: "side", nested: true }).then((v) => { if (subFor === b) subFor = null; if (v != null) close(v, true); });
      const sub = document.body.lastElementChild;
      closeSub = () => { subFor = null; closeSub = () => {}; sub.isConnected && sub.dispatchEvent(new Event("k-sub-close")); };
    };
    let query = "";
    const search = opts.search ? el("input", { className: "k-input k-input-sm k-menu-search", type: "search", placeholder: "Search…", ariaLabel: "Search" }) : null;
    const list = el("div");
    const hasIcon = entries.some((it) => it.icon);
    const render = () => {
      const q = query.toLowerCase();
      const shown = entries.filter((it) => it.sep || it.title || !q || String(it.label).toLowerCase().includes(q));
      list.replaceChildren(...shown.map((it) => {
        if (it.sep) return q ? null : el("div", { className: "k-menu-sep", role: "separator" });
        if (it.title) return q ? null : el("div", { className: "k-menu-title", textContent: it.title });
        const b = el("button", { type: "button", className: mods("k-menu-item", (it.danger ? "danger " : "") + (it.feature ? "feature" : "")), role: it.checked != null ? "menuitemcheckbox" : "menuitem", tabIndex: -1 },
          it.icon ? icon(it.icon) : hasIcon ? el("span", { className: "k-icon" }) : null, el("span", { className: "k-grow k-truncate", textContent: it.label }),
          it.badge ? el("span", { className: "k-menu-badge", textContent: it.badge }) : null, it.hint ? el("span", { className: "k-menu-hint", textContent: it.hint }) : null,
          it.more || it.sub ? icon("chevronRight", "k-menu-more") : null);
        if (it.checked != null) b.setAttribute("aria-checked", String(!!it.checked));
        if (it.disabled) b.setAttribute("aria-disabled", "true");
        b.onclick = () => (it.sub ? openSub(it, b) : pick(it, b));
        b.onpointermove = () => { activate(b); if (it.sub) openSub(it, b); else closeSub(); };
        if (it.sub) b.setAttribute("aria-haspopup", "menu");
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
      close(it.value, true);
    };
    let cleanup = () => {};
    const close = (v, restore = true) => {
      if (!box.isConnected) return;
      closeSub();
      cleanup();
      box.remove();
      if (!opts.nested) { openMenu = null; openAnchor = null; }
      if (!isPoint && anchor.setAttribute) {
        anchor.setAttribute("aria-expanded", "false");
        if (restore) anchor.focus({ preventScroll: true });
      }
      resolve(v);
    };
    box.onkeydown = (e) => {
      if (e.key === "ArrowDown") { e.preventDefault(); move(1); }
      else if (e.key === "ArrowUp") { e.preventDefault(); move(-1); }
      else if (e.key === "Home" || e.key === "End") { e.preventDefault(); const xs = itemsEls(); activate(e.key === "Home" ? xs[0] : xs[xs.length - 1]); }
      else if (e.key === "Enter" || (e.key === " " && document.activeElement !== search)) { const a = list.querySelector("[data-active]"); if (a) { e.preventDefault(); a.click(); } }
      else if (e.key === "ArrowRight") { const a = list.querySelector("[data-active]"); if (a && a.getAttribute("aria-haspopup")) { e.preventDefault(); a.click(); } }
      else if (e.key === "ArrowLeft" && opts.nested) { e.preventDefault(); e.stopPropagation(); close(null, true); }
      else if (e.key === "Tab") close(null, false);
      else if (!search && e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
        const xs = itemsEls();
        const cur = xs.indexOf(list.querySelector("[data-active]"));
        const ch = e.key.toLowerCase();
        for (let k = 1; k <= xs.length; k++) {
          const hit = xs[(cur + k) % xs.length];
          if (hit.textContent.trim().toLowerCase().startsWith(ch)) { activate(hit); break; }
        }
      }
    };
    if (search) { search.oninput = () => { query = search.value; render(); move(1); }; box.append(search); }
    box.append(list);
    render();
    document.body.append(box);
    place(box, rect, opts.align);
    if (!isPoint && anchor.setAttribute) {
      if (!anchor.hasAttribute("aria-haspopup")) anchor.setAttribute("aria-haspopup", "menu");
      anchor.setAttribute("aria-expanded", "true");
    }
    cleanup = closeOn(box, isPoint ? null : anchor, close);
    box.addEventListener("k-sub-close", () => close(null, false));
    if (!opts.nested) { openMenu = close; openAnchor = isPoint ? null : anchor; }
    (search || box).focus({ preventScroll: true });
    if (!search) move(1);
  });
}

// dropdown(button, items | () => items, onSelect, opts): opens a menu under the button on click / ArrowDown.
export function dropdown(button, items, onSelect, opts = {}) {
  const open = async () => {
    if (openAnchor === button) { openMenu(null, true); return; }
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
  const close = () => { if (!box.isConnected) return; cleanup(); box.remove(); opts.onClose && opts.onClose(); };
  cleanup = closeOn(box, anchor, close);
  (box.querySelector("input, button, select, textarea") || box).focus({ preventScroll: true });
  return close;
}

// ---------- Combobox (one value) and Combochip (many values, shown as chips): searchable dropdowns ----------
// combobox / combochip({ options: [{ label, value }] | string[], value, search, placeholder, onChange }) -> <div role="combobox">
// The returned element has .value (value, or array for combochip) and fires "change".
export const combobox = (o = {}) => picker("combobox", false, o);
export const combochip = (o = {}) => picker("combochip", true, o);
function picker(kind, multiple, { options = [], value = null, search = true, placeholder = "Select…", onChange, className = "" }) {
  const opts = options.map((o) => (typeof o === "object" ? o : { label: String(o), value: o }));
  let current = multiple ? [...(value || [])] : value;
  const trigger = el("div", { className: "k-select k-" + kind + " " + className, tabIndex: 0, attrs: { role: "combobox", "aria-haspopup": "listbox", "aria-expanded": "false" } });
  const labelOf = (v) => (opts.find((o) => o.value === v) || { label: String(v) }).label;
  const paint = () => {
    const vals = multiple ? current : current == null ? [] : [current];
    if (!vals.length) return trigger.replaceChildren(el("span", { className: "k-" + kind + "-placeholder", textContent: placeholder }));
    if (!multiple) return trigger.replaceChildren(el("span", { className: "k-truncate", textContent: labelOf(current) }));
    trigger.replaceChildren(...vals.map((v) => {
      const x = el("button", { type: "button", className: "k-chip-remove", textContent: "×", ariaLabel: "Remove " + labelOf(v) });
      x.onclick = (e) => {
        e.stopPropagation();
        if (trigger.getAttribute("aria-disabled") === "true") return;
        if (openAnchor === trigger) openMenu(null, false);
        set(current.filter((c) => c !== v));
      };
      return el("span", { className: "k-chip" }, labelOf(v), x);
    }));
  };
  const set = (v) => { current = v; paint(); trigger.dispatchEvent(new Event("change", { bubbles: true })); onChange && onChange(current); };
  Object.defineProperty(trigger, "value", { get: () => current, set: (v) => { current = multiple ? [...(v || [])] : (v ?? null); paint(); } });
  const open = async () => {
    if (trigger.getAttribute("aria-disabled") === "true") return;
    if (openAnchor === trigger) { openMenu(null, true); return; }
    const items = opts.map((o) => ({ ...o, checked: multiple ? current.includes(o.value) : o.value === current }));
    if (multiple) {
      await menu(trigger, items, { search, keepOpen: true, onPick: (v, it) => set(it.checked ? [...current, v] : current.filter((c) => c !== v)) });
    } else {
      const v = await menu(trigger, items, { search });
      if (v != null) set(v);
    }
  };
  trigger.onclick = (e) => { if (!e.target.closest(".k-chip-remove")) open(); };
  trigger.onkeydown = (e) => { if (e.target === trigger && (e.key === "Enter" || e.key === " " || e.key === "ArrowDown")) { e.preventDefault(); open(); } };
  paint();
  return trigger;
}

// ---------- Drawer ----------
// drawer({ title, body, side: "left" | "right", width }) -> { el, close }
const FOCUSABLE = 'a[href], button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])';
export function drawer({ title = "", body = "", side = "left", width } = {}) {
  const closeBtn = btn("flat square sm", "x", null, { ariaLabel: "Close" });
  const panel = el("aside", { className: "k-drawer-panel", role: "dialog", ariaModal: "true", tabIndex: -1 },
    el("div", { className: "k-row k-between k-drawer-head" }, el("div", { className: "k-h3", textContent: title }), closeBtn), body);
  const root = el("div", { className: mods("k-drawer", side === "right" ? "right" : "") }, panel);
  if (width) root.style.setProperty("--k-drawer-w", width);
  document.body.append(root);
  const prev = document.activeElement;
  let closed = false;
  const key = (e) => {
    if (e.key === "Escape") return close();
    if (e.key !== "Tab") return;
    const list = [...panel.querySelectorAll(FOCUSABLE)].filter((n) => !n.closest("[hidden]"));
    if (!list.length) { e.preventDefault(); panel.focus(); return; }
    const first = list[0], last = list[list.length - 1];
    if (e.shiftKey && (document.activeElement === first || document.activeElement === panel)) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  };
  const close = () => {
    if (closed) return;
    closed = true;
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

const sortCollator = new Intl.Collator(undefined, { numeric: true });
function sortBy(th) {
  const tableEl = th.closest("table"), tbody = tableEl && tableEl.tBodies[0];
  if (!tbody) return;
  const col = [...th.parentNode.children].indexOf(th);
  const dir = th.getAttribute("aria-sort") === "ascending" ? "descending" : "ascending";
  th.parentNode.querySelectorAll("th[aria-sort]").forEach((x) => x.setAttribute("aria-sort", "none"));
  th.setAttribute("aria-sort", dir);
  const val = (tr) => { const td = tr.children[col]; const raw = td.dataset.sortValue ?? td.textContent.trim(); const n = Number(raw); return raw !== "" && Number.isFinite(n) ? n : raw; };
  const cmp = (x, y) => (typeof x === "number" && typeof y === "number" ? x - y : sortCollator.compare(String(x), String(y)));
  const rows = [...tbody.rows].sort((a, b) => cmp(val(a), val(b)) * (dir === "ascending" ? 1 : -1));
  tbody.append(...rows);
}

// ---------- Pagination ----------
// pagination({ pages, page, onChange }) -> <nav>. Shows first, last, current ±1 and gaps.
export function pagination({ pages = 0, page = 1, onChange } = {}) {
  const total = Math.max(0, Math.floor(pages || 0));
  let cur = total ? Math.max(1, Math.min(Math.floor(page || 1), total)) : 1;
  const nav = el("nav", { className: "k-pagination", ariaLabel: "Pagination" });
  const draw = () => {
    const want = new Set([1, total, cur - 1, cur, cur + 1].filter((p) => p >= 1 && p <= total));
    const list = [...want].sort((a, b) => a - b);
    const kids = [btn("sm", "chevronLeft", null, { ariaLabel: "Previous", disabled: !total || cur <= 1, onclick: () => go(cur - 1) })];
    list.forEach((p, i) => {
      if (i && p - list[i - 1] > 1) kids.push(el("span", { className: "k-faint", textContent: "…", style: "align-self:center" }));
      const b = btn("sm", null, String(p), { onclick: () => go(p) });
      if (p === cur) b.setAttribute("aria-current", "page");
      kids.push(b);
    });
    kids.push(btn("sm", "chevronRight", null, { ariaLabel: "Next", disabled: !total || cur >= total, onclick: () => go(cur + 1) }));
    nav.replaceChildren(...kids);
  };
  const go = (p) => { cur = Math.max(1, Math.min(p, total)); draw(); onChange && onChange(cur); };
  draw();
  return nav;
}

// ---------- Rating ----------
// rating({ name, max: 5, value, size: "sm" | "lg", onChange }) -> <div class="k-rating"> with .value
let ratingUid = 0;
export function rating({ name = "k-rating-" + (++ratingUid), max = 5, value = 0, size = "", onChange } = {}) {
  const box = el("div", { className: mods("k-rating", size), role: "radiogroup" });
  for (let i = 1; i <= max; i++) {
    const r = el("input", { type: "radio", name, className: "k-rating-star", value: String(i), ariaLabel: i + " of " + max, checked: i === value });
    r.onchange = () => onChange && onChange(i);
    box.append(r);
  }
  Object.defineProperty(box, "value", {
    get: () => Number((box.querySelector(":checked") || {}).value || 0),
    set: (v) => { const n = Number(v) || 0; box.querySelectorAll(".k-rating-star").forEach((r) => { r.checked = Number(r.value) === n; }); },
  });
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
  if (!t || t.disabled || t.getAttribute("aria-disabled") === "true" || getComputedStyle(t).getPropertyValue("--k-fx-ripple").trim() !== "1") return;
  const r = t.getBoundingClientRect(), size = Math.max(r.width, r.height);
  if (getComputedStyle(t).position === "static") t.style.position = "relative";
  const s = el("span", { className: "k-ripple" });
  Object.assign(s.style, { width: size + "px", height: size + "px", left: e.clientX - r.left - size / 2 + "px", top: e.clientY - r.top - size / 2 + "px" });
  const clip = el("span", { className: "k-ripple-clip" }, s);
  t.append(clip);
  const drop = () => clip.remove();
  s.addEventListener("animationend", drop, { once: true });
  setTimeout(drop, 700);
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
  installSegDrag(root);
  const isOff = (n) => n.disabled || n.getAttribute("aria-disabled") === "true";
  root.addEventListener("click", (e) => {
    const toggle = e.target.closest(".k-btn-toggle, .k-swap");
    if (toggle && !isOff(toggle)) {
      toggle.setAttribute("aria-pressed", String(toggle.getAttribute("aria-pressed") !== "true"));
      toggle.dispatchEvent(new Event("change", { bubbles: true }));
    }
    const seg = e.target.closest(".k-seg-item");
    if (seg && !isOff(seg)) {
      const group = seg.closest(".k-seg");
      group.querySelectorAll(".k-seg-item").forEach((x) => x.setAttribute("aria-pressed", String(x === seg)));
      centerItem(seg);
      group.dispatchEvent(new CustomEvent("change", { detail: seg.dataset.value ?? seg.textContent.trim() }));
    }
    const tab = e.target.closest(".k-tabs .k-tab");
    if (tab && !isOff(tab) && tab.closest(".k-tabs").dataset.manual === undefined) selectTab(tab);
    const th = e.target.closest(".k-table th[aria-sort]");
    if (th) sortBy(th);
  });
  root.addEventListener("keydown", (e) => {
    const tab = e.target.closest && e.target.closest(".k-tabs .k-tab");
    if (tab && (e.key === "ArrowRight" || e.key === "ArrowLeft" || e.key === "Home" || e.key === "End")) {
      const list = tab.closest(".k-tabs");
      if (list.dataset.manual !== undefined) return;
      const tabs = [...list.querySelectorAll(".k-tab:not(:disabled):not([aria-disabled='true'])")];
      if (!tabs.length) return;
      e.preventDefault();
      const idx = e.key === "Home" ? 0 : e.key === "End" ? tabs.length - 1 : (tabs.indexOf(tab) + (e.key === "ArrowRight" ? 1 : -1) + tabs.length) % tabs.length;
      selectTab(tabs[idx], true);
    }
    const th = e.target.closest && e.target.closest(".k-table th[aria-sort]");
    if (th && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); sortBy(th); }
  });
  root.addEventListener("input", (e) => { if (e.target.classList && e.target.classList.contains("k-range")) rangeFill(e.target); });
  root.addEventListener("dragover", (e) => { const f = e.target.closest && e.target.closest(".k-file"); if (f) f.classList.add("k-file-over"); });
  root.addEventListener("dragleave", (e) => { const f = e.target.closest && e.target.closest(".k-file"); if (f) f.classList.remove("k-file-over"); });
  root.addEventListener("drop", (e) => { const f = e.target.closest && e.target.closest(".k-file"); if (f) f.classList.remove("k-file-over"); });
  const scan = (node) => {
    if (!node || (node.nodeType !== 1 && node.nodeType !== 9)) return;
    if (node.nodeType === 1 && node.tagName === "INPUT" && node.classList.contains("k-range")) return rangeFill(node);
    const inputs = node.getElementsByTagName("input");
    for (let i = 0; i < inputs.length; i++) if (inputs[i].classList.contains("k-range")) rangeFill(inputs[i]);
  };
  scan(document);
  new MutationObserver((ms) => ms.forEach((m) => m.addedNodes.forEach(scan))).observe(document.documentElement, { childList: true, subtree: true });
}
install();
