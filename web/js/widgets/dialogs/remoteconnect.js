// remoteconnect.js — kit.remoteconnect(): a dialog that shows how a phone opens this app: QR code, URL, copy, rotate token.
// Needs kit.BindRemote on the Go side ("remote/info", and "remote/rotate" when the app can rotate).
import { btn, busy, closeOutside, el } from "../../base/dom.js";
import { call } from "../../base/transport.js";
import { copyBtn } from "../../services/clipboard.js";
import { confirm } from "../../services/dialog.js";
import { toast } from "../../services/toast.js";
import { qrcode } from "../../../qr/qrcode.js";
import { winHead } from "../../base/winhead.js";
import { chrome as paint } from "../../base/chrome.js";

// qrSvg renders text as an inline SVG string (error correction M, the smallest version that fits).
export function qrSvg(text) {
  const q = qrcode(0, "M");
  q.addData(text);
  q.make();
  return q.createSvgTag({ scalable: true, margin: 0 });
}

let rcSeq = 0;

// await remoteconnect({ title, chrome }) -> resolves when the dialog closes. chrome styles the head and button strip, as on kit.dialog.
// "remote/info" replies { url, note, canRotate }: url "" means remote access is off, and note says why.
export function remoteconnect({ title = "Open on your phone", chrome = {} } = {}) {
  return new Promise((resolve) => {
    const prev = document.activeElement;
    let url = "", rotating = false;
    const tid = "k-rc-t-" + ++rcSeq;
    const err = el("div", { className: "k-alert k-alert-danger", hidden: true });
    const note = el("p", { className: "k-faint k-small" });
    const qr = el("div", { className: "k-remote-qr", role: "img", ariaLabel: "QR code of the phone address" });
    const input = el("input", { className: "k-input k-input-sm k-remote-url", readOnly: true, ariaLabel: "Phone address" });
    const copy = copyBtn("Copy", () => url);
    const rotate = btn("sm flat", "refresh", "New token");
    const body = el("div", { className: "k-stack k-gap-2 k-remote-body" }, qr, el("div", { className: "k-row k-gap-2" }, input, copy));
    const h = chrome.head === false ? null : winHead(title, { movable: false, onClose: () => dlg.close() });
    if (h) h.title.id = tid;
    const foot = el("div", { className: "k-dialog-foot" }, rotate, btn("primary", null, "Done", { onclick: () => dlg.close() }));
    paint(h && h.head, foot, chrome);
    const dlg = el("dialog", { className: "k-dialog k-remote", attrs: h ? { "aria-labelledby": tid } : { "aria-label": title } }, ...(h ? [h.head] : []),
      el("div", { className: "k-dialog-body k-stack k-gap-3" }, err, body, note), foot);
    document.body.append(dlg);

    const show = (info) => {
      if (!dlg.open) return;
      url = info.url || "";
      err.hidden = true;
      body.hidden = !url;
      rotate.hidden = !url || !info.canRotate;
      note.textContent = info.note || "";
      input.value = url;
      qr.innerHTML = url ? qrSvg(url) : ""; // the SVG comes from the QR library only; url is encoded data, never markup
    };
    const fail = (e) => { if (!dlg.open) return; err.hidden = false; err.textContent = e.message || String(e); body.hidden = true; rotate.hidden = true; };
    rotate.onclick = async () => {
      if (rotating) return;
      rotating = true;
      try {
        if (!(await confirm("Phones that saved the old address must open the new one.", { title: "Rotate the token?", ok: "Rotate", danger: true }))) return;
        if (!dlg.open) return;
        const info = await busy(rotate, call("remote/rotate"));
        if (!dlg.open) return;
        show(info);
        toast("New token", "success");
      } catch (e) { fail(e); } finally { rotating = false; }
    };
    input.onfocus = () => input.select();
    dlg.addEventListener("close", () => {
      resolve();
      dlg.remove();
      if (prev && prev.isConnected && prev.focus) prev.focus({ preventScroll: true });
    });
    closeOutside(dlg, () => dlg.close());
    dlg.showModal();
    call("remote/info").then(show, fail);
  });
}
