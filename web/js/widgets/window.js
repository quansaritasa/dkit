// window.js — floating window (win) and settings window (settings): centered, movable, resizable, maximizable.
import { closeOutside, el, focusInput, icon } from "../base/dom.js";
import { winHead } from "../base/winhead.js";
import { avatar } from "../controls/avatar.js";
import { settingsSearch } from "./dialogs/settingssearch.js";
import { setForm } from "./dialogs/setform.js";
import { t } from "../base/text.js";

const KEEP = 64; // px of the window that must stay on screen
const FOCUSABLE = 'a[href], button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])';
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const winStack = [];

// win({ title, body, modal = true, flush, onClose, focusInput }) -> { el, body, close, toggleMax }
// Size via --k-win-w / --k-win-h on el. Move: drag the header. Resize: bottom-right corner. Esc or X closes, and so does a click on a modal window's dimmed background. Nothing is focused on open; focusInput: true focuses the first text field.
export function win({ title = "", body = "", modal = true, flush = false, onClose, focusInput: focusFirst = false } = {}) {
  const { head, setMax } = winHead(title, { onMax: () => toggleMax(), onClose: () => close() });
  const bodyEl = el("div", { className: "k-win-body" + (flush ? " k-win-flush" : "") }, body);
  const box = el("div", { className: "k-win", role: "dialog", ariaLabel: title, ariaModal: modal ? "true" : null, tabIndex: -1 }, head, bodyEl);
  const root = el("div", { className: "k-win-layer", attrs: { "data-modal": modal } }, box);
  document.body.append(root);
  const prev = document.activeElement;

  const place = (left, top) => {
    box.style.left = clamp(left, KEEP - box.offsetWidth, innerWidth - KEEP) + "px";
    box.style.top = clamp(top, 0, innerHeight - head.offsetHeight) + "px";
  };
  place((innerWidth - box.offsetWidth) / 2, (innerHeight - box.offsetHeight) / 2);

  const toggleMax = () => {
    setMax(box.toggleAttribute("data-max"));
  };
  head.onpointerdown = (e) => {
    if (e.button || box.hasAttribute("data-max") || (e.target instanceof Element && e.target.closest("button"))) return;
    const dx = e.clientX - box.offsetLeft, dy = e.clientY - box.offsetTop;
    head.setPointerCapture(e.pointerId);
    const end = () => { head.onpointermove = head.onpointerup = head.onpointercancel = head.onlostpointercapture = null; };
    head.onpointermove = (m) => place(m.clientX - dx, m.clientY - dy);
    head.onpointerup = head.onpointercancel = head.onlostpointercapture = end;
  };
  const keep = () => place(box.offsetLeft, box.offsetTop);
  addEventListener("resize", keep);

  let closed = false;
  const close = () => {
    if (closed) return;
    closed = true;
    const i = winStack.lastIndexOf(close);
    if (i >= 0) winStack.splice(i, 1);
    removeEventListener("resize", keep);
    document.removeEventListener("keydown", onKey);
    root.remove();
    if (prev && prev.isConnected && prev.focus) prev.focus();
    if (onClose) onClose();
  };
  winStack.push(close);
  closeOutside(root, close); // a non-modal layer takes no pointer events, so only modal windows close this way
  const onKey = (e) => {
    if (winStack[winStack.length - 1] !== close) return;
    if (e.defaultPrevented || document.querySelector("dialog:modal") || [...document.querySelectorAll(".k-menu, .k-popover")].some((n) => n.getClientRects().length)) return; // only an open menu or popover takes Esc; a hidden one left in the page does not
    if (e.key === "Escape") return close();
    if (!modal || e.key !== "Tab") return;
    const list = [...box.querySelectorAll(FOCUSABLE)].filter((n) => !n.closest("[hidden]"));
    if (!list.length) { e.preventDefault(); box.focus(); return; }
    const first = list[0], last = list[list.length - 1];
    if (!box.contains(document.activeElement)) { e.preventDefault(); (e.shiftKey ? last : first).focus(); }
    else if (e.shiftKey && (document.activeElement === first || document.activeElement === box)) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  };
  document.addEventListener("keydown", onKey); // nothing is focused, so Esc is heard on the document
  if (focusFirst) focusInput(box);
  return { el: box, body: bodyEl, close, toggleMax };
}

// settingsRow(title, desc, control) -> k-field row: label + hint on the left, control on the right.
// A lone input/select/textarea control gets an id and the label points at it, so a click on the title focuses it.
let setId = 0;
export function settingsRow(title, desc, control) {
  const input = control instanceof HTMLElement && control.matches("input, select, textarea") ? control : null;
  if (input && !input.id) input.id = "k-set-" + ++setId;
  return el("div", { className: "k-field k-set-row" },
    el(input ? "label" : "div", { className: "k-field-label k-set-title", textContent: title, ...(input && { htmlFor: input.id }) }),
    desc ? el("div", { className: "k-field-hint k-set-desc", textContent: desc }) : null,
    control ? el("div", { className: "k-set-control" }, control) : null);
}
// settingsGroup(title, ...rows) -> k-group fieldset: legend + rows
export function settingsGroup(title, ...rows) {
  return el("fieldset", { className: "k-group k-set-group" }, el("legend", { textContent: title }), ...rows);
}

// settings({ title, sections: [{ id, label, icon, group, sep, title, desc, render }], user: { name, email, src, section }, active, onUser, dense, ...winOpts })
// icon: kit icon name shown before the nav label. title heads the section in search results; desc is only searched. group: a caption over a run of sections; sep: a line
// above this section in the nav (a section without a caption). dense: tighter rows and pane; setDense(on) switches it later.
// render() -> Node | string. user.section opens that section; otherwise onUser(event) runs. Returns win's handle plus show(id).
// A search box on top (Mod+F) searches every section's rows; clicking a tab while searching scrolls to that section's hits.
export function settings({ title = t("settings"), sections = [], user, active, onUser, dense, ...rest } = {}) {
  const items = new Map(), pane = el("div", { className: "k-win-pane" });
  const list = el("div", { className: "k-win-nav-list k-sidenav" });
  let group;
  for (const s of sections) {
    if (s.group && s.group !== group) list.append(el("div", { className: "k-win-nav-title", textContent: s.group }));
    else if (s.sep && list.lastChild) list.append(el("hr", { className: "k-win-nav-sep" }));
    group = s.group;
    const b = el("button", { type: "button", className: "k-sidenav-item", onclick: () => (find.searching() ? find.jump(s.id) : show(s.id)) });
    b.append(...(s.icon ? [icon(s.icon)] : []), el("span", { className: "k-sidenav-label", textContent: s.label }));
    items.set(s.id, b); list.append(b);
  }
  const nav = el("nav", { className: "k-win-nav", ariaLabel: title }, list);
  let userBtn;
  if (user) {
    userBtn = el("button", { type: "button", className: "k-win-user", onclick: (e) => (user.section ? show(user.section) : onUser && onUser(e)) },
      avatar({ name: user.name, src: user.src }),
      el("span", { className: "k-win-user-text" }, el("span", { className: "k-win-user-name", textContent: user.name }), user.email ? el("span", { className: "k-win-user-sub", textContent: user.email }) : null));
    nav.append(el("div", { className: "k-win-nav-foot" }, userBtn));
  }
  let cur, cleanupSection = null;
  const teardown = () => { if (cleanupSection) { try { cleanupSection(); } catch { /* ignore */ } cleanupSection = null; } };
  const find = settingsSearch({ sections, pane, list, items, show: (id) => show(id), current: () => cur, onStart: teardown });
  function show(id) {
    const s = sections.find((x) => x.id === id) || sections[0];
    if (!s) return;
    teardown();
    find.clear(); cur = s.id;
    const mark = (b, on) => (on ? b.setAttribute("aria-current", "page") : b.removeAttribute("aria-current"));
    for (const [k, b] of items) mark(b, k === s.id);
    if (userBtn) mark(userBtn, user.section === s.id);
    const out = s.render ? s.render() : "";
    if (typeof s.destroy === "function") cleanupSection = () => s.destroy();
    else if (out && typeof out.destroy === "function") cleanupSection = () => out.destroy();
    pane.replaceChildren(setForm("k-gap-5", out)); // no title over the pane: the nav already names the open section
    pane.scrollTop = 0;
  }
  const modF = (e) => { if ((e.metaKey || e.ctrlKey) && !e.altKey && e.key.toLowerCase() === "f") { e.preventDefault(); find.input.focus(); find.input.select(); } }; // Mod+F jumps to the search box
  const onClose = () => { find.clear(); teardown(); document.removeEventListener("keydown", modF); if (rest.onClose) rest.onClose(); };
  const w = win({ title, body: [find.bar, el("div", { className: "k-win-set-main" }, nav, pane)], flush: true, ...rest, onClose });
  w.body.classList.add("k-win-set");
  const setDense = (on) => w.body.classList.toggle("k-win-set-dense", !!on);
  setDense(dense);
  document.addEventListener("keydown", modF);
  show(active || (sections[0] && sections[0].id));
  return { ...w, show, setDense };
}
