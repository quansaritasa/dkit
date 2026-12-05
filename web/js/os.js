// os.js — tags <html data-os="mac|win|linux" > so CSS can size type per platform (see base.css).
// An app can force a value by setting data-os itself before kit.js loads.
const p = typeof navigator === "undefined" ? "" : navigator.userAgentData?.platform || navigator.platform || "";
const touch = typeof navigator !== "undefined" && navigator.maxTouchPoints > 1; // iPadOS reports MacIntel
export const os = /^mac/i.test(p) && !touch ? "mac" : /^win/i.test(p) ? "win" : /linux/i.test(p) ? "linux" : "other";
if (typeof document !== "undefined" && !document.documentElement.dataset.os) document.documentElement.dataset.os = os;
