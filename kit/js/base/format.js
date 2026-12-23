// format.js — intents, duration/number formatters, status pills.
import { el, mods } from "./dom.js";

export const INTENTS = ["primary", "success", "warn", "danger", "info", "neutral"];

export function fmtDur(sec) {
  const s = Number.isFinite(sec) ? Math.max(0, Math.floor(sec)) : 0;
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), ss = String(s % 60).padStart(2, "0");
  return h ? h + ":" + String(m).padStart(2, "0") + ":" + ss : m + ":" + ss;
}

const nf = new Intl.NumberFormat();
export const fmtNum = (n, opts) => (opts ? new Intl.NumberFormat(undefined, opts) : nf).format(n);

// statusClass maps a free-form status word to an intent: success | warn | danger | info | "".
export function statusClass(s) {
  s = String(s || "").toLowerCase();
  if (s === "done" || s === "running" || s === "ok" || s === "success") return "success";
  if (s === "blocked" || s === "needs you" || s === "warn" || s === "warning") return "warn";
  if (/fail|stop|error/.test(s)) return "danger";
  if (s === "to ship") return "primary";
  if (s === "inbox" || s === "backlog" || s === "doing" || s === "new" || s === "info") return "info";
  return "";
}
export function statusPill(s) {
  return el("span", { className: mods("k-status", statusClass(s)), textContent: s || "" });
}
