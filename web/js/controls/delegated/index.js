// delegated/index.js — document-level behaviour installed once: ripple, toggle, swap, segmented, tabs, toolbar keys, range fill.
import { el, fire } from "../../base/dom.js";
import { centerItem, installSegDrag } from "./segscroll.js";
import { sortBy } from "../table.js";
import { toolbarKey } from "./toolbar.js";
import { ratio } from "./slider.js";
import { onClick as accordionClick, onToggle, syncAria } from "../accordion/dom.js";

function rangeFill(r) {
  const min = Number(r.min || 0), max = Number(r.max || 100), v = Number(r.value);
  r.style.setProperty("--k-range-pct", ratio(v, min, max) * 100 + "%");
}
function ripple(e) {
  const t = e.target instanceof Element ? e.target.closest(".k-btn, .k-fx-ripple, .k-menu-item, .k-seg-item, .k-tab") : null;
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
function ownTabs(list) {
  return [...list.querySelectorAll(".k-tab")].filter((t) => t.closest(".k-tabs") === list);
}
function selectTab(tab, focus) {
  const list = tab.closest(".k-tabs");
  if (!list) return;
  ownTabs(list).forEach((t) => {
    const on = t === tab;
    t.setAttribute("aria-selected", String(on));
    t.tabIndex = on ? 0 : -1;
    const id = t.getAttribute("aria-controls");
    if (id && document.getElementById(id)) document.getElementById(id).hidden = !on;
  });
  if (focus) tab.focus();
  fire(list, "change", tab.dataset.value ?? tab.textContent.trim());
}

const installed = new WeakMap();
export function install(root = typeof document !== "undefined" ? document : null) {
  if (!root) return () => {};
  if (installed.has(root)) return installed.get(root);
  const ac = new AbortController(), opt = { signal: ac.signal };
  root.addEventListener("pointerdown", ripple, opt);
  const stopSeg = installSegDrag(root);
  const isOff = (n) => n.disabled || n.getAttribute("aria-disabled") === "true";
  const hit = (e, sel) => (e.target instanceof Element ? e.target.closest(sel) : null);
  root.addEventListener("click", (e) => {
    const toggle = hit(e, ".k-btn-toggle, .k-swap");
    if (toggle && !isOff(toggle)) {
      const on = toggle.getAttribute("aria-pressed") !== "true";
      toggle.setAttribute("aria-pressed", String(on));
      fire(toggle, "change", on);
    }
    const seg = hit(e, ".k-seg-item");
    if (seg && !isOff(seg)) {
      const group = seg.closest(".k-seg");
      if (group) {
        group.querySelectorAll(".k-seg-item").forEach((x) => x.setAttribute("aria-pressed", String(x === seg)));
        centerItem(seg);
        fire(group, "change", seg.dataset.value ?? seg.textContent.trim());
      }
    }
    const tab = hit(e, ".k-tabs .k-tab");
    if (tab && !isOff(tab) && tab.closest(".k-tabs").dataset.manual === undefined) selectTab(tab);
    const th = hit(e, ".k-table th[aria-sort]");
    if (th) sortBy(th);
  }, opt);
  root.addEventListener("click", accordionClick, opt);
  root.addEventListener("toggle", onToggle, { ...opt, capture: true });
  root.querySelectorAll?.("details.k-accordion").forEach(syncAria); // closed panels never fire toggle
  root.addEventListener("keydown", toolbarKey, opt);
  root.addEventListener("keydown", (e) => {
    const tab = hit(e, ".k-tabs .k-tab");
    if (tab && (e.key === "ArrowRight" || e.key === "ArrowLeft" || e.key === "Home" || e.key === "End")) {
      const list = tab.closest(".k-tabs");
      if (list.dataset.manual !== undefined) return;
      const tabs = ownTabs(list).filter((t) => !isOff(t));
      if (!tabs.length) return;
      e.preventDefault();
      const idx = e.key === "Home" ? 0 : e.key === "End" ? tabs.length - 1 : (tabs.indexOf(tab) + (e.key === "ArrowRight" ? 1 : -1) + tabs.length) % tabs.length;
      selectTab(tabs[idx], true);
    }
    const th = hit(e, ".k-table th[aria-sort]");
    if (th && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); sortBy(th); }
  }, opt);
  root.addEventListener("input", (e) => { if (e.target instanceof Element && e.target.classList.contains("k-range")) rangeFill(e.target); }, opt);
  root.addEventListener("dragover", (e) => { const f = hit(e, ".k-file"); if (f) f.classList.add("k-file-over"); }, opt);
  root.addEventListener("dragleave", (e) => { const f = hit(e, ".k-file"); if (f) f.classList.remove("k-file-over"); }, opt);
  root.addEventListener("drop", (e) => { const f = hit(e, ".k-file"); if (f) f.classList.remove("k-file-over"); }, opt);
  const scan = (node) => {
    if (!node || (node.nodeType !== 1 && node.nodeType !== 9 && node.nodeType !== 11)) return;
    if (node.nodeType === 1 && node.tagName === "INPUT" && node.classList.contains("k-range")) return rangeFill(node);
    node.querySelectorAll?.("input.k-range").forEach(rangeFill);
  };
  scan(root);
  const mo = new MutationObserver((ms) => ms.forEach((m) => m.addedNodes.forEach(scan)));
  const target = root === document ? document.documentElement : root;
  if (target) mo.observe(target, { childList: true, subtree: true });
  const stop = () => { ac.abort(); mo.disconnect(); stopSeg(); installed.delete(root); };
  installed.set(root, stop);
  return stop;
}
if (typeof document !== "undefined") install();
