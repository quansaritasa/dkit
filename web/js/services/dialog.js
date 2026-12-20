// dialog.js — styled async dialog and confirm (native confirm() is unreliable in webviews).
import { btn, closeOutside, el, focusInput, mods } from "../base/dom.js";
import { windowize } from "./dialogwin.js";

let dlgSeq = 0;

// dialog({ title, body: Node|string, buttons: [{ label, value, variants }], size: "sm"|"lg", movable: bool, focusInput: bool })
// Nothing is focused on open; focusInput: true focuses the first text field. -> Promise<value | null>
export function dialog({ title = "", body = "", buttons = [{ label: "OK", value: true, variants: "primary" }], size = "", movable = false, focusInput: focusFirst = false } = {}) {
  return new Promise((resolve) => {
    const prev = document.activeElement;
    const d = el("dialog", { className: mods("k-dialog", size) });
    let settled = false;
    const done = (v) => {
      if (settled) return;
      settled = true;
      d.close();
      d.remove();
      if (prev && prev.isConnected && prev.focus) prev.focus({ preventScroll: true });
      resolve(v);
    };
    const btns = buttons.map((b) => { const x = btn(b.variants || "", b.icon, b.label); x.onclick = () => done(b.value); return x; });
    const titleId = title ? "k-dlg-t-" + ++dlgSeq : "";
    const head = movable ? windowize(d, title) : (title ? el("div", { className: "k-dialog-title", textContent: title }) : null);
    if (head && titleId) { (head.querySelector(".k-dialog-grip") || head).id = titleId; d.setAttribute("aria-labelledby", titleId); }
    // A string body is the detail under the title: its own block, so CSS can set it apart from the title.
    const main = typeof body === "string" ? (body ? el("div", { className: "k-dialog-text", textContent: body }) : null) : body;
    d.append(el("div", { className: "k-dialog-body" }, head, main),
      el("div", { className: "k-dialog-foot" }, ...btns));
    d.oncancel = (e) => { e.preventDefault(); done(null); };
    closeOutside(d, () => done(null));
    document.body.append(d);
    d.showModal();
    document.activeElement?.blur?.(); // showModal() focuses the first control; keep focus off the buttons
    if (focusFirst) focusInput(d);
  });
}
export async function confirm(message, opts = {}) {
  const { title = "", ok = "OK", cancel = "Cancel", danger = false } = opts;
  const v = await dialog({ title, body: message, buttons: [{ label: cancel, value: false }, { label: ok, value: true, variants: danger ? "danger" : "primary" }] });
  return v === true;
}
