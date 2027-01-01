// dialog.js — styled async dialog and confirm (native confirm() is unreliable in webviews).
import { btn, closeOutside, el, focusInput, mods } from "../base/dom.js";
import { windowize } from "./dialogwin.js";
import { winHead } from "../base/winhead.js";
import { chrome as paint } from "../base/chrome.js";
import { t } from "../base/text.js";

let dlgSeq = 0;

// exitDone resolves when the .k-dialog-out transition ends (timer as backstop); at once when nothing animates.
function exitDone(d) {
  const ms = typeof getComputedStyle === "function" ? parseFloat(getComputedStyle(d).transitionDuration) * 1000 : 0;
  if (!(ms > 1)) return Promise.resolve();
  return new Promise((r) => {
    const own = (e) => { if (e.target === d) { d.removeEventListener("transitionend", own); r(); } }; // a child's hover transition bubbles here too
    d.addEventListener("transitionend", own);
    setTimeout(() => { d.removeEventListener("transitionend", own); r(); }, ms + 60);
  });
}

// dialog({ title, body: Node|string, buttons: [{ label, value, variants }], size: "sm"|"lg", movable: bool, resizable: bool, focusInput: bool, chrome })
// A title (or movable / resizable) adds the kit.win head; resizable also adds a corner grip that sizes it: title, Maximize/Restore, Close (resolves null), a full-width line under it.
// chrome ({ head, line, headBg, headInk, footLine, footBg, footInk }) styles the head and the button strip; head: false leaves the head out (no drag then).
// Nothing is focused on open; focusInput: true focuses the first text field. -> Promise<value | null>
export function dialog({ title = "", body = "", buttons = [{ label: t("ok"), value: true, variants: "primary" }], size = "", movable = false, resizable = false, focusInput: focusFirst = false, chrome = {} } = {}) {
  return new Promise((resolve) => {
    const prev = document.activeElement;
    const d = el("dialog", { className: mods("k-dialog", size) });
    let settled = false;
    const done = (v) => {
      if (settled) return;
      settled = true;
      document.removeEventListener("keydown", onEnter, true);
      d.classList.add("k-dialog-out");
      exitDone(d).then(() => {
        d.close();
        d.remove();
        if (prev && prev.isConnected && prev.focus) prev.focus({ preventScroll: true });
        resolve(v);
      });
    };
    const btns = buttons.map((b) => { const x = btn(b.variants || "", b.icon, b.label); x.onclick = () => done(b.value); return x; });
    const titleId = title ? "k-dlg-t-" + ++dlgSeq : "";
    let head = null;
    if (resizable) movable = true;
    if (chrome.head === false) { movable = false; if (title) d.setAttribute("aria-label", title); }
    else if (title || movable) {
      const h = winHead(title, { movable, onClose: () => done(null), onMax: () => h.setMax(d.classList.toggle("k-dialog-max")) });
      head = movable ? windowize(d, h.head, { resize: resizable }) : h.head;
      if (titleId) { h.title.id = titleId; d.setAttribute("aria-labelledby", titleId); }
    }
    // A string body is the detail under the title: its own block, so CSS can set it apart from the title.
    const main = typeof body === "string" ? (body ? el("div", { className: "k-dialog-text", textContent: body }) : null) : body;
    // The text describes the dialog, and names it when there is no title (confirm(message) alone).
    if (main && typeof body === "string") { main.id = "k-dlg-d-" + ++dlgSeq; d.setAttribute("aria-describedby", main.id); if (!title) d.setAttribute("aria-labelledby", main.id); }
    const foot = el("div", { className: "k-dialog-foot" }, ...btns);
    paint(head, foot, chrome);
    d.append(...(head ? [head] : []), el("div", { className: "k-dialog-body" }, main), foot);
    d.oncancel = (e) => { e.preventDefault(); done(null); };
    // Enter presses the last (primary) button, unless focus sits on a control that owns Enter.
    // A held Enter (e.repeat) is ignored: the key that opened confirm() must not also accept it.
    // On document: nothing is focused on open, so keys reach the body, not the dialog.
    const onEnter = (e) => {
      if (e.key !== "Enter" || e.repeat || e.isComposing || e.shiftKey || e.altKey || e.ctrlKey || e.metaKey || !btns.length) return;
      if ([...document.querySelectorAll("dialog[open]")].pop() !== d) return; // a dialog opened over this one
      if (e.target.closest?.("button, a[href], textarea, select, [contenteditable='true'], [contenteditable='']")) return;
      e.preventDefault();
      e.stopPropagation();
      btns[btns.length - 1].click();
    };
    document.addEventListener("keydown", onEnter, true); // capture: page shortcuts never see this Enter
    closeOutside(d, () => done(null));
    document.body.append(d);
    d.showModal();
    document.activeElement?.blur?.(); // showModal() focuses the first control; keep focus off the buttons
    if (focusFirst) focusInput(d);
  });
}
export async function confirm(message, opts = {}) {
  const { title = "", ok = t("ok"), cancel = t("cancel"), danger = false, chrome } = opts;
  const v = await dialog({ title, body: message, chrome, buttons: [{ label: cancel, value: false }, { label: ok, value: true, variants: danger ? "danger" : "primary" }] });
  return v === true;
}
