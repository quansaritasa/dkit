// tabbar/index.js — a bar of document tabs: a top strip or a vertical rail. Pinned tabs, a close button,
// a badge, a dirty dot, keys, wheel-scroll and drag (drag.js) to reorder and to move a tab to another bar of the same group.
// tabbar(host, opts) -> TabbarHandle. host becomes .k-tabs.k-tabbar[role=tablist][data-manual]; set(items, active) paints it.
// Tabs are .k-tab.k-tabbar-tab, so any k-tabs-* variant on the host (pills, cards, folder, edge...) styles them.
// item: { id, label, icon?, tip?, pinned?, closable?, dirty?, badge? }. Pinned tabs cannot be closed.
// A chosen tab also fires a bubbling "change" event with the id as detail.
// opts: { vertical, group, name, compact, onSelect(id), onClose(id), onContext(event, id), onMove({ id, bar, index, order }),
//         onOverflow(bool), decorate(tabEl, item) }. onMove gets the bar's name and the ids of that bar in their new order.
import { el, fire, icon } from "../../base/dom.js";
import { t } from "../../base/text.js";
import { bindDrag, unbindDrag } from "./drag.js";

const KEYS = { h: ["ArrowLeft", "ArrowRight"], v: ["ArrowUp", "ArrowDown"] };

export function tabbar(host, opts = {}) {
  const o = { vertical: false, compact: false, ...opts };
  let items = [], active = null, over = null, ro = null;
  host.classList.add("k-tabs", "k-tabbar");
  host.dataset.manual = ""; // the shared k-tabs click/arrow handler stays out: this bar selects by id
  host.setAttribute("role", "tablist");
  const tabs = () => [...host.querySelectorAll(":scope > .k-tabbar-tab")];
  const byId = (id) => tabs().find((n) => n.dataset.id === String(id));

  function build(it) {
    const on = it.id === active;
    const label = el("span", { className: "k-tabbar-label", textContent: it.label || "" });
    const tab = el("div", { className: "k-tab k-tabbar-tab", tabIndex: on ? 0 : -1,
      attrs: { role: "tab", "aria-selected": String(on), "data-id": it.id, "data-pinned": !!it.pinned, "data-dirty": !!it.dirty, "data-tip": it.tip || null, "aria-label": o.compact && it.icon ? it.label : null } },
      it.icon ? icon(it.icon) : null, label);
    if (it.badge != null && it.badge !== "") tab.append(el("span", { className: "k-tabbar-badge", textContent: String(it.badge) }));
    if (it.dirty && (!it.closable || it.pinned)) tab.append(el("span", { className: "k-tabbar-dot", attrs: { "aria-hidden": "true" } }));
    if (it.closable && !it.pinned) {
      tab.append(el("button", { type: "button", className: "k-tabbar-x", tabIndex: -1, ariaLabel: t("close") + " " + (it.label || ""),
        onclick: (e) => { e.stopPropagation(); if (o.onClose) o.onClose(it.id); } }, icon("x")));
    }
    if (o.decorate) o.decorate(tab, it);
    return tab;
  }

  function set(next, act = active) {
    items = next || [];
    active = act;
    const had = host.contains(document.activeElement) ? document.activeElement.dataset.id : null;
    host.replaceChildren(...items.map(build));
    if (!items.some((x) => x.id === active) && host.firstElementChild) host.firstElementChild.tabIndex = 0;
    if (had) byId(had)?.focus();
    measure();
    scrollToActive();
  }

  function select(id) { fire(host, "change", id); if (o.onSelect) o.onSelect(id); }

  // Nudge the bar by just enough to show the active tab, never past it, so the tabs around it stay put.
  function scrollToActive() {
    const tab = host.querySelector('[aria-selected="true"]');
    if (!tab) return;
    const b = host.getBoundingClientRect(), r = tab.getBoundingClientRect(), edge = 8;
    if (o.vertical) {
      if (r.top < b.top + edge) host.scrollTop -= b.top + edge - r.top;
      else if (r.bottom > b.bottom - edge) host.scrollTop += r.bottom - (b.bottom - edge);
    } else if (r.left < b.left + edge) host.scrollLeft -= b.left + edge - r.left;
    else if (r.right > b.right - edge) host.scrollLeft += r.right - (b.right - edge);
  }

  function overflowing() {
    return o.vertical ? host.scrollHeight > host.clientHeight + 1 : host.scrollWidth > host.clientWidth + 1;
  }
  // data-more-start / data-more-end: tabs hide past that edge, so the CSS fades it.
  function edges() {
    const pos = o.vertical ? host.scrollTop : Math.abs(host.scrollLeft);
    const max = o.vertical ? host.scrollHeight - host.clientHeight : host.scrollWidth - host.clientWidth;
    host.toggleAttribute("data-more-start", pos > 1);
    host.toggleAttribute("data-more-end", pos < max - 1);
  }
  function measure() {
    const now = overflowing();
    host.toggleAttribute("data-overflow", now);
    edges();
    if (now !== over) { over = now; if (o.onOverflow) o.onOverflow(now); }
  }

  function setVertical(v) {
    o.vertical = !!v;
    host.classList.toggle("k-tabbar-v", o.vertical);
    host.setAttribute("aria-orientation", o.vertical ? "vertical" : "horizontal");
    measure();
  }

  // Keys: arrows along the bar move focus, Home/End jump, Enter/Space opens, Delete closes,
  // Shift+F10 / the menu key opens the tab's menu, Mod+Shift+arrow moves the tab one place.
  function onKey(e) {
    const tab = e.target; // only the focused tab itself: a field put inside a tab (a rename box) keeps its keys
    if (!tab.classList || !tab.classList.contains("k-tabbar-tab") || tab.parentElement !== host) return;
    const list = tabs(), i = list.indexOf(tab), [prev, next] = KEYS[o.vertical ? "v" : "h"];
    const step = e.key === prev ? -1 : e.key === next ? 1 : 0;
    if (step && (e.metaKey || e.ctrlKey) && e.shiftKey) {
      const j = i + step;
      if (j < 0 || j >= list.length) return;
      e.preventDefault();
      const order = list.map((n) => n.dataset.id);
      order.splice(j, 0, order.splice(i, 1)[0]);
      if (o.onMove) o.onMove({ id: tab.dataset.id, bar: o.name, index: j, order });
      return;
    }
    let to = null;
    if (step) to = list[(i + step + list.length) % list.length];
    else if (e.key === "Home") to = list[0];
    else if (e.key === "End") to = list[list.length - 1];
    else if (e.key === "Enter" || e.key === " ") { e.preventDefault(); select(tab.dataset.id); return; }
    else if (e.key === "Delete" && tab.querySelector(".k-tabbar-x")) { e.preventDefault(); if (o.onClose) o.onClose(tab.dataset.id); return; }
    else if ((e.key === "F10" && e.shiftKey) || e.key === "ContextMenu") {
      e.preventDefault();
      const r = tab.getBoundingClientRect();
      if (o.onContext) o.onContext({ clientX: r.left, clientY: r.bottom, target: tab, preventDefault() {} }, tab.dataset.id);
      return;
    }
    if (!to) return;
    e.preventDefault();
    for (const n of list) n.tabIndex = n === to ? 0 : -1;
    to.focus();
  }

  function onClick(e) {
    const tab = e.target.closest(".k-tabbar-tab");
    if (!tab || tab.parentElement !== host || host.hasAttribute("data-dragged")) return;
    select(tab.dataset.id);
  }
  function onAux(e) { // middle click closes, like a browser tab
    const tab = e.target.closest(".k-tabbar-tab");
    if (e.button === 1 && tab && tab.querySelector(".k-tabbar-x") && o.onClose) { e.preventDefault(); o.onClose(tab.dataset.id); }
  }
  function onMenu(e) {
    const tab = e.target.closest(".k-tabbar-tab");
    if (!tab || tab.parentElement !== host || !o.onContext) return;
    e.preventDefault();
    o.onContext(e, tab.dataset.id);
  }
  // The strip hides its scrollbar, so a plain mouse wheel scrolls it sideways.
  function onWheel(e) {
    if (o.vertical || host.scrollWidth <= host.clientWidth || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
    e.preventDefault();
    host.scrollLeft += e.deltaY;
  }

  host.addEventListener("keydown", onKey);
  host.addEventListener("click", onClick);
  host.addEventListener("auxclick", onAux);
  host.addEventListener("contextmenu", onMenu);
  host.addEventListener("wheel", onWheel, { passive: false });
  host.addEventListener("scroll", edges, { passive: true });
  if (typeof ResizeObserver === "function") { ro = new ResizeObserver(measure); ro.observe(host); }

  const handle = {
    el: host,
    get name() { return o.name; },
    get vertical() { return o.vertical; },
    set, setVertical, scrollToActive, overflowing,
    active: () => active,
    items: () => items.slice(),
    focus(id) { const n = byId(id ?? active) || host.firstElementChild; if (n) n.focus(); },
    move(info) { if (o.onMove) o.onMove(info); },
    destroy() {
      unbindDrag(handle);
      if (ro) ro.disconnect();
      host.removeEventListener("keydown", onKey);
      host.removeEventListener("click", onClick);
      host.removeEventListener("auxclick", onAux);
      host.removeEventListener("contextmenu", onMenu);
      host.removeEventListener("wheel", onWheel);
      host.removeEventListener("scroll", edges);
      host.replaceChildren();
    },
  };
  setVertical(o.vertical);
  bindDrag(handle, o.group);
  return handle;
}
