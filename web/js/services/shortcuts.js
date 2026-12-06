// shortcuts.js — keyboard shortcut registry plus a help sheet.
// register({ keys: "mod+k" | "g t", label, group, run, when, allowInInput }) -> unregister fn. "mod" = Cmd on macOS, Ctrl elsewhere.
// help() opens a k-dialog.k-shortcuts listing registered shortcuts by group; bound to "?" by default.
import { el } from "../base/dom.js";
import { dialog } from "./dialog.js";

const isMac = typeof navigator !== "undefined" && /mac|iphone|ipad/i.test(navigator.platform || navigator.userAgent);
const ALIAS = { esc: "escape", space: " ", up: "arrowup", down: "arrowdown", left: "arrowleft", right: "arrowright", plus: "+" };
const entries = new Set();
let buf = 0, timer = 0, helpOpen = false, bound = false;

function parse(keys) {
  return keys.trim().split(/\s+/).map((step) => {
    const parts = step.toLowerCase().split(/\+(?=.)/);
    const key = parts.pop();
    return { key: ALIAS[key] || key, mod: parts.includes("mod"), ctrl: parts.includes("ctrl"), alt: parts.includes("alt"), shift: parts.includes("shift") };
  });
}
function hit(s, e) {
  if ((e.key || "").toLowerCase() !== s.key) return false;
  const mod = isMac ? e.metaKey : e.ctrlKey;
  if (s.mod !== mod || s.alt !== e.altKey) return false;
  if (!s.mod && s.ctrl !== (isMac ? e.ctrlKey : false)) return false;
  if (isMac && !s.mod && e.metaKey) return false;
  return /^[a-z0-9]$/.test(s.key) || s.shift ? s.shift === e.shiftKey : true; // symbols like "?" carry their own shift
}
function typing(t) {
  return !!t && t.nodeType === 1 && (/^(input|textarea|select)$/i.test(t.tagName) || t.isContentEditable);
}
function reset() { buf = 0; clearTimeout(timer); for (const x of entries) x.progress = 0; }
function onKey(e) {
  if (e.defaultPrevented || e.isComposing || /^(shift|control|alt|meta)$/i.test(e.key)) return;
  const inInput = typing(e.target);
  let fired = false, pending = false;
  for (const x of entries) {
    if (inInput && !x.allowInInput) continue;
    if (x.progress !== buf || !hit(x.seq[buf], e)) { x.progress = 0; continue; }
    if (x.seq.length === buf + 1) {
      x.progress = 0;
      if (x.when && !x.when(e)) continue;
      if (!fired) { fired = true; e.preventDefault(); x.run(e); }
    } else { x.progress = buf + 1; pending = true; }
  }
  if (fired || !pending) return reset();
  buf++;
  clearTimeout(timer);
  timer = setTimeout(reset, 1000);
}
function bind() {
  if (bound || typeof document === "undefined") return;
  bound = true;
  document.addEventListener("keydown", onKey);
}

export function register({ keys, label = "", group = "General", run, when, allowInInput = false } = {}) {
  if (!keys || typeof run !== "function") throw new Error("shortcuts.register needs keys and run");
  const x = { keys, label, group, run, when, allowInInput, seq: parse(keys), progress: 0 };
  entries.add(x);
  bind();
  return () => entries.delete(x);
}

function chip(keys) {
  const out = el("span", { className: "k-shortcuts-keys" });
  keys.trim().split(/\s+/).forEach((step, i) => {
    if (i) out.append(el("span", { className: "k-shortcuts-then", textContent: "then" }));
    for (const p of step.split(/\+(?=.)/)) {
      const k = p.toLowerCase();
      const t = k === "mod" ? (isMac ? "⌘" : "Ctrl") : k === "shift" && isMac ? "⇧" : k === "alt" && isMac ? "⌥" : p.length === 1 ? p.toUpperCase() : p[0].toUpperCase() + p.slice(1);
      out.append(el("kbd", { className: "k-kbd", textContent: t }));
    }
  });
  return out;
}

export function help() {
  if (helpOpen) return Promise.resolve(null);
  const groups = new Map();
  const ok = (x) => { try { return !x.when || x.when(); } catch { return false; } };
  for (const x of entries) if (x.label && ok(x)) (groups.get(x.group) || groups.set(x.group, []).get(x.group)).push(x);
  const body = el("div", { className: "k-shortcuts-body" });
  if (!groups.size) body.append(el("div", { className: "k-shortcuts-empty", textContent: "No shortcuts registered" }));
  for (const [g, list] of groups) {
    body.append(el("div", { className: "k-shortcuts-group", textContent: g }));
    for (const x of list) body.append(el("div", { className: "k-shortcuts-row" }, el("span", { textContent: x.label }), chip(x.keys)));
  }
  helpOpen = true;
  const p = dialog({ title: "Keyboard shortcuts", body, buttons: [{ label: "Close", value: true }] });
  const d = document.querySelector("dialog.k-dialog:last-of-type");
  if (d) d.classList.add("k-shortcuts");
  return p.finally(() => { helpOpen = false; });
}

export const shortcuts = { register, help };
register({ keys: "?", label: "Show keyboard shortcuts", group: "General", run: help });
