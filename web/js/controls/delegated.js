// delegated.js — document-level behaviour installed once: ripple, toggle, swap, segmented, tabs, range fill.
import { el } from "../base/dom.js";
import { centerItem, installSegDrag } from "./segscroll.js";
import { sortBy } from "./table.js";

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
