// pickpath.js — kit.pickFolder() / kit.pickFile(): the OS dialog where the host has one, a kit dialog where it does not.
// The OS dialog is the kitwails route folderpicker/pick or filepicker/pick ({ path, title } -> { path }, "" when cancelled).
// Without it (a browser, a host that lacks the route): kit.folderpicker for a folder, a typed path for a file.
import { el } from "../../base/dom.js";
import { call, transportName } from "../../base/transport.js";
import { dialog } from "../../services/dialog.js";
import { folderpicker } from "./folderpicker.js";

// native -> the picked path, "" when cancelled, null when the host has no OS dialog.
async function native(route, title, path) {
  if ((await transportName().catch(() => "")) !== "wails") return null;
  try { return (await call(route, { title, path })).path || ""; } catch (e) {
    if (/unknown|not found|no route|not ready/i.test(String(e?.message || e))) return null;
    throw e;
  }
}

async function typed(title, path) {
  const input = el("input", { className: "k-input", placeholder: "/path/to/file", ariaLabel: "File path", value: path || "" });
  const ok = await dialog({ title, body: input, focusInput: true,
    buttons: [{ label: "Cancel", value: false }, { label: "Open", value: true, variants: "primary" }] });
  return ok ? input.value.trim() || null : null;
}

// await pickFolder({ title, path }) -> folder path | null. path: where the dialog starts.
export async function pickFolder({ title = "Open folder", path = "" } = {}) {
  const p = await native("folderpicker/pick", title, path);
  return p === null ? folderpicker({ title, git: false }) : p || null;
}

// await pickFile({ title, path }) -> file path | null. path: a folder or a file whose folder the dialog starts in.
export async function pickFile({ title = "Open file", path = "" } = {}) {
  const p = await native("filepicker/pick", title, path);
  return p === null ? typed(title) : p || null;
}
