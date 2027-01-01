// menu.js — menu / dropdown / context menu: keyboard list, search, submenus.
import { el, icon, mods, topLayer } from "../../base/dom.js";
import { anchorTo, closeOn, host, place, pressedOn, release, reveal } from "../float.js";
import { t } from "../../base/text.js";
import { chrome as paint } from "../../base/chrome.js";
import { moveNext, movePrev, first, last, typeahead, selectHighlighted } from "./state.js";

// ---------- Menu ----------
// menu(anchor | {x, y}, items, opts) -> Promise<value | null>
// items: { label, value, icon, hint, badge, more, feature, danger, disabled, checked, font }  (font: a CSS font-family the label draws in)  (more: trailing chevron; feature: highlighted row) | { sep: true } | { title: "Group" }
// opts: { align: "start" | "end", search: bool, keepOpen: bool, minWidth: px, title: string | Node, onPick(value, item), chrome }  (title: a read-only header on top, e.g. what was right-clicked; chrome: { head, line, headBg, headInk } styles it)
// item.sub: [items] opens a second list beside the row (hover, click or ArrowRight; ArrowLeft goes back). Picking inside it resolves the whole menu.
// opts.onActive(item, row): called when a row becomes active (hover or arrow keys), e.g. to show a preview beside the menu.
// opts.listbox: true | "multi" makes the popup a listbox of options for a combobox-style anchor (picker.js, select.js): checked becomes
// aria-selected, and the focused search box (or the list) points at the active option.
let openMenu = null;
let openAnchor = null;
let itemUid = 0;
const rowItem = new WeakMap();
export function menu(anchor, items, opts = {}) { return build(anchor, items, opts).promise; }
// build: menu(), plus the box it opened, so openSub can close the nested menu it started.
function build(anchor, items, opts) {
  if (openMenu && !opts.nested) openMenu(null, false);
  let box;
  const promise = new Promise((resolve) => {
    const entries = items.map((it) => ({ ...it }));
    const isPoint = anchor && typeof anchor.x === "number" && !anchor.getBoundingClientRect;
    const rect = isPoint ? new DOMRect(anchor.x, anchor.y, 0, 0) : anchor.getBoundingClientRect();
    box = el("div", { className: "k-menu", role: opts.listbox ? null : "menu", tabIndex: -1, attrs: { "data-k-sub": opts.nested || null, popover: topLayer ? "auto" : null } });
    let subFor = null, closeSub = () => {};
    const openSub = (it, b) => {
      if (subFor === b) return;
      closeSub();
      subFor = b;
      const sub = build(b, it.sub, { align: "side", nested: true, onPick: opts.onPick });
      sub.promise.then((v) => { if (subFor === b) subFor = null; if (v != null) close(v, true); });
      closeSub = () => { subFor = null; closeSub = () => {}; sub.box.isConnected && sub.box.dispatchEvent(new Event("k-sub-close")); };
    };
    let query = "";
    const search = opts.search ? el("input", { className: "k-input k-input-sm k-menu-search", type: "search", placeholder: t("search"), ariaLabel: t("searchName") }) : null;
    const list = opts.listbox ? el("div", { id: "k-mi-" + ++itemUid, tabIndex: -1, attrs: { role: "listbox", "aria-multiselectable": opts.listbox === "multi" ? "true" : null } }) : el("div");
    const mark = opts.listbox ? "aria-selected" : "aria-checked";
    const owner = opts.listbox ? search || list : box; // the focused element names the active row
    if (opts.listbox && search) for (const [k, v] of [["role", "combobox"], ["aria-expanded", "true"], ["aria-autocomplete", "list"], ["aria-controls", list.id]]) search.setAttribute(k, v);
    const hasIcon = entries.some((it) => it.icon);
    const render = () => {
      const q = query.toLowerCase();
      const shown = entries.filter((it) => it.sep || it.title || !q || String(it.label).toLowerCase().includes(q));
      list.replaceChildren(...shown.map((it) => {
        if (it.sep) return q ? null : el("div", { className: "k-menu-sep", role: "separator" });
        if (it.title) return q ? null : el("div", { className: "k-menu-title", textContent: it.title });
        const b = el("button", { id: "k-mi-" + ++itemUid, type: "button", className: mods("k-menu-item", (it.danger ? "danger " : "") + (it.feature ? "feature" : "")), role: opts.listbox ? "option" : it.checked != null ? "menuitemcheckbox" : "menuitem", tabIndex: -1 },
          it.icon ? icon(it.icon) : hasIcon ? el("span", { className: "k-icon" }) : null, el("span", { className: "k-grow k-truncate", textContent: it.label, attrs: { style: it.font ? `font-family: ${it.font}` : null } }),
          it.badge ? el("span", { className: "k-menu-badge", textContent: it.badge }) : null, it.hint ? el("span", { className: "k-menu-hint", textContent: it.hint }) : null,
          it.more || it.sub ? icon("chevronRight", "k-menu-more") : null);
        rowItem.set(b, it);
        if (it.checked != null) b.setAttribute(mark, String(!!it.checked));
        if (it.disabled) b.setAttribute("aria-disabled", "true");
        b.onclick = () => (it.sub ? openSub(it, b) : pick(it, b));
        b.onpointermove = () => { activate(b); if (it.sub) openSub(it, b); else closeSub(); };
        if (it.sub) b.setAttribute("aria-haspopup", "menu");
        return b;
      }).filter(Boolean));
      if (!list.querySelector(".k-menu-item")) list.append(el("div", { className: "k-menu-empty", textContent: t("noMatch") }));
    };
    const itemsEls = () => [...list.querySelectorAll(".k-menu-item:not([aria-disabled='true'])")];
    const activate = (b) => {
      list.querySelectorAll("[data-active]").forEach((x) => x.removeAttribute("data-active"));
      if (b) { b.setAttribute("data-active", ""); owner.setAttribute("aria-activedescendant", b.id); reveal(box, b); }
      else owner.removeAttribute("aria-activedescendant");
      if (opts.onActive) opts.onActive(b ? rowItem.get(b) : null, b);
    };
    // pure index logic lives in state.js; rows here are the enabled item buttons, so labels come from their text
    const go = (fn, ...a) => {
      const xs = itemsEls();
      const rows = xs.map((x) => ({ label: x.textContent }));
      const i = fn(rows, xs.indexOf(list.querySelector("[data-active]")), ...a);
      if (i >= 0) activate(xs[i]);
    };
    const activeRow = () => {
      const xs = itemsEls(), i = selectHighlighted(xs.map((x) => ({ label: x.textContent })), xs.indexOf(list.querySelector("[data-active]")));
      return i >= 0 ? xs[i] : null;
    };
    const move = (d) => go(d > 0 ? moveNext : movePrev);
    const pick = (it, b) => {
      if (it.disabled) return;
      if (opts.keepOpen) {
        it.checked = !it.checked;
        b.setAttribute(mark, String(it.checked));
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
      release(box);
      box.remove();
      if (!opts.nested) { openMenu = null; openAnchor = null; }
      if (!isPoint && anchor.setAttribute) {
        anchor.setAttribute("aria-expanded", "false");
        if (opts.listbox) anchor.removeAttribute("aria-controls");
        if (restore) anchor.focus({ preventScroll: true });
      }
      resolve(v);
    };
    box.onkeydown = (e) => {
      if (e.key === "ArrowDown") { e.preventDefault(); move(1); }
      else if (e.key === "ArrowUp") { e.preventDefault(); move(-1); }
      else if (e.key === "Home" || e.key === "End") { e.preventDefault(); go((rows) => (e.key === "Home" ? first : last)(rows)); }
      else if (e.key === "Enter" || (e.key === " " && document.activeElement !== search)) { const a = activeRow(); if (a) { e.preventDefault(); a.click(); } }
      else if (e.key === "ArrowRight") { const a = list.querySelector("[data-active]"); if (a && a.getAttribute("aria-haspopup")) { e.preventDefault(); a.click(); } }
      else if (e.key === "ArrowLeft" && opts.nested) { e.preventDefault(); e.stopPropagation(); close(null, true); }
      else if (e.key === "Tab") close(null, false);
      else if (!search && e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) go(typeahead, e.key);
    };
    if (opts.title && opts.chrome?.head !== false) { const mh = el("div", { className: "k-menu-head" }, opts.title); paint(mh, null, opts.chrome); box.append(mh); }
    if (search) { search.oninput = () => { query = search.value; render(); move(1); }; box.append(search); }
    box.append(list);
    render();
    if (opts.minWidth) box.style.minWidth = opts.minWidth + "px";
    host(isPoint ? anchor.from : anchor).append(box); // a point menu from a modal (drawer, dialog) goes inside it, or the inert body eats its clicks
    if (topLayer) box.showPopover();
    if (isPoint || !anchorTo(box, anchor, opts.align)) place(box, rect, opts.align);
    if (!isPoint && anchor.setAttribute) {
      if (!anchor.hasAttribute("aria-haspopup")) anchor.setAttribute("aria-haspopup", opts.listbox ? "listbox" : "menu");
      if (opts.listbox) anchor.setAttribute("aria-controls", list.id);
      anchor.setAttribute("aria-expanded", "true");
    }
    cleanup = closeOn(box, isPoint ? null : anchor, close);
    box.addEventListener("k-sub-close", () => close(null, false));
    if (!opts.nested) { openMenu = close; openAnchor = isPoint ? null : anchor; }
    (search || owner).focus({ preventScroll: true });
    if (!search) { const xs = itemsEls(); activate(xs.find((x) => x.getAttribute(mark) === "true") || xs[0]); } // opens on the ticked row, else the first
  });
  return { promise, box };
}

// dropdown(button, items | () => items, onSelect, opts): opens a menu under the button on click / ArrowDown.
// closeIfOpenOn closes the open top-level menu when it belongs to anchor; true when it did.
export function closeIfOpenOn(anchor, restoreFocus) {
  if (openAnchor !== anchor) return pressedOn(anchor); // light dismiss just closed it on this press: the click is the same gesture
  openMenu(null, restoreFocus);
  return true;
}
export function dropdown(button, items, onSelect, opts = {}) {
  const open = async () => {
    if (closeIfOpenOn(button, true)) return;
    const v = await menu(button, typeof items === "function" ? items() : items, opts);
    if (v != null && onSelect) onSelect(v);
  };
  const onKey = (e) => { if (e.key === "ArrowDown") { e.preventDefault(); open(); } };
  button.addEventListener("click", open);
  button.addEventListener("keydown", onKey);
  button.destroy = () => { button.removeEventListener("click", open); button.removeEventListener("keydown", onKey); };
  return button;
}

// contextMenu(target, items | (event) => items, onSelect, opts): right-click menu at the pointer.
export function contextMenu(target, items, onSelect, opts = {}) {
  const onCtx = async (e) => {
    e.preventDefault();
    const v = await menu({ x: e.clientX, y: e.clientY, from: e.target }, typeof items === "function" ? items(e) : items,
      { ...opts, title: typeof opts.title === "function" ? opts.title(e) : opts.title });
    if (v != null && onSelect) onSelect(v, e);
  };
  target.addEventListener("contextmenu", onCtx);
  target.destroy = () => target.removeEventListener("contextmenu", onCtx);
  return target;
}
