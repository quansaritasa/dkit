// remoteconnect.js — kit.remoteconnect(): a dialog that shows how a phone opens this app: QR code, URL, copy, rotate token.
// Needs kit.BindRemote on the Go side ("remote/info", and "remote/rotate" when the app can rotate).
import { btn, closeOutside, el } from "../base/dom.js";
import { call } from "../base/transport.js";
import { copyBtn } from "../services/clipboard.js";
import { confirm } from "../services/dialog.js";
import { toast } from "../services/toast.js";
import { qrcode } from "../../qr/qrcode.js";

// qrSvg renders text as an inline SVG string (error correction M, the smallest version that fits).
export function qrSvg(text) {
  const q = qrcode(0, "M");
  q.addData(text);
  q.make();
  return q.createSvgTag({ scalable: true, margin: 0 });
}

// await remoteconnect({ title }) -> resolves when the dialog closes.
// "remote/info" replies { url, note, canRotate }: url "" means remote access is off, and note says why.
export function remoteconnect({ title = "Open on your phone" } = {}) {
  return new Promise((resolve) => {
    let url = "";
    const err = el("div", { className: "k-alert k-alert-danger", hidden: true });
    const note = el("p", { className: "k-faint k-small" });
    const qr = el("div", { className: "k-remote-qr", role: "img", ariaLabel: "QR code of the phone address" });
    const input = el("input", { className: "k-input k-input-sm k-remote-url", readOnly: true, ariaLabel: "Phone address" });
    const copy = copyBtn("Copy", () => url);
    const rotate = btn("sm flat", "refresh", "New token");
    const body = el("div", { className: "k-stack k-gap-2 k-remote-body" }, qr, el("div", { className: "k-row k-gap-2" }, input, copy));
    const dlg = el("dialog", { className: "k-dialog k-remote" }, el("div", { className: "k-stack k-gap-3 k-pad-lg" },
      el("div", { className: "k-h3", textContent: title }), err, body, note,
      el("div", { className: "k-row k-gap-2 k-between" }, rotate, btn("primary", null, "Done", { onclick: () => dlg.close() }))));
    document.body.append(dlg);

    const show = (info) => {
      url = info.url || "";
      err.hidden = true;
      body.hidden = !url;
      rotate.hidden = !url || !info.canRotate;
      note.textContent = info.note || "";
      input.value = url;
      qr.innerHTML = url ? qrSvg(url) : ""; // the SVG comes from the QR library only; url is encoded data, never markup
    };
    const fail = (e) => { err.hidden = false; err.textContent = e.message || String(e); body.hidden = true; rotate.hidden = true; };
    rotate.onclick = async () => {
      if (!(await confirm("Phones that saved the old address must open the new one.", { title: "Rotate the token?", ok: "Rotate", danger: true }))) return;
      try { show(await call("remote/rotate")); toast("New token", "success"); } catch (e) { fail(e); }
    };
    input.onfocus = () => input.select();
    dlg.addEventListener("close", () => { resolve(); dlg.remove(); });
    closeOutside(dlg, () => dlg.close());
    dlg.showModal();
    call("remote/info").then(show, fail);
  });
}
