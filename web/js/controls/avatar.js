// avatar.js — avatar with image, initials and presence dot.
import { el, mods } from "../base/dom.js";

// ---------- Avatar ----------
// avatar({ name, src, size: "sm" | "lg" | "xl", presence: "online" | "busy" | "away" | "offline", square })
export function avatar({ name = "", src = "", size = "", presence = "", square = false } = {}) {
  const initials = name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join("");
  const a = el("span", { className: mods("k-avatar", size + (square ? " square" : "")), title: name, attrs: presence ? { "data-presence": presence } : null },
    src ? el("img", { src, alt: name }) : initials || "?");
  return a;
}
