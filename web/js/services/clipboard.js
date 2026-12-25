// clipboard.js — copyBtn: a button that copies text and flashes "Copied".
import { btn, icon } from "../base/dom.js";
import { toast } from "./toast.js";
import { t } from "../base/text.js";

export function copyBtn(label, text, props) {
  const b = btn("", "copy", label, props);
  let timer = 0;
  b.onclick = async () => {
    try { await navigator.clipboard.writeText(typeof text === "function" ? text() : text); } catch { return toast(t("copyFailed"), "danger"); }
    clearTimeout(timer);
    b.replaceChildren(icon("check"), t("copied"));
    timer = setTimeout(() => b.replaceChildren(icon("copy"), label), 1200);
  };
  return b;
}
