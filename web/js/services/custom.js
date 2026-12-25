// custom.js — user overrides on top of any skin (css/custom.css). Saved in localStorage "kit-custom", applied on load.
//   custom.set({ accent: "#e11d48", bw: 2, depth: 3 })  merge; null or "" clears a key
//   custom.get() -> { ...values }   custom.reset()   custom.css() -> CSS text an app can ship instead
// Keys: text bg panel head accent line, table thtext thbg rowbg altbg rowtext hovtext hovbg seltext selbg, k-sel-* line sel (CSS colours), bw depth (px), radius scale (numbers). Fires "kit:custom".
const KEY = "kit-custom";
export const customKeys = {
  text: "color", bg: "color", panel: "color", head: "color", accent: "color", line: "color",
  thtext: "color", thbg: "color", rowbg: "color", altbg: "color", rowtext: "color", hovtext: "color", hovbg: "color", seltext: "color", selbg: "color", sel: "color",
  bw: "px", depth: "px", radius: "number", scale: "number",
};
let values = {};

const unit = (k, v) => (customKeys[k] === "px" ? `${v}px` : String(v));

function apply(root = document.documentElement) {
  const on = [];
  for (const k of Object.keys(customKeys)) {
    const v = values[k];
    if (v === undefined) root.style.removeProperty(`--k-u-${k}`);
    else { root.style.setProperty(`--k-u-${k}`, unit(k, v)); on.push(k); }
  }
  if (on.length) root.dataset.kCustom = on.join(" "); else delete root.dataset.kCustom;
}

function save() {
  try {
    if (Object.keys(values).length) localStorage.setItem(KEY, JSON.stringify(values));
    else localStorage.removeItem(KEY);
  } catch { /* storage may be unavailable */ }
}

function changed() {
  apply();
  save();
  document.dispatchEvent(new CustomEvent("kit:custom", { detail: { ...values } }));
}

export const custom = {
  keys: customKeys,
  get: () => ({ ...values }),
  set(next = {}) {
    for (const [k, v] of Object.entries(next)) {
      if (!(k in customKeys)) continue;
      if (v === null || v === undefined || v === "") delete values[k];
      else values[k] = customKeys[k] === "color" ? String(v) : Number(v);
    }
    changed();
  },
  reset() { values = {}; changed(); },
  css() {
    const ks = Object.keys(values);
    if (!ks.length) return "";
    const decls = ks.map((k) => `  --k-u-${k}: ${unit(k, values[k])};`).join("\n");
    return `/* put data-k-custom="${ks.join(" ")}" on <html> */\n:root {\n${decls}\n}\n`;
  },
};

(function init() {
  if (typeof document === "undefined") return;
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) || "{}");
    if (saved && typeof saved === "object") for (const k of Object.keys(customKeys)) if (k in saved) values[k] = saved[k];
  } catch { /* bad or blocked storage: no overrides */ }
  if (Object.keys(values).length) apply();
})();
