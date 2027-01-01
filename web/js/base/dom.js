// dom.js — el/mods, icons, buttons, caret, busy, clamp, topLayer. No state, no imports.

// ---------- DOM helpers ----------
// el(tag, props, ...children): props are DOM properties; data-*/aria-* go through "attrs": { "data-x": 1 }.
export function el(tag, props, ...kids) {
  const { attrs, ...rest } = props || {};
  const e = Object.assign(document.createElement(tag), rest);
  if (attrs) for (const [k, v] of Object.entries(attrs)) if (v != null && v !== false) e.setAttribute(k, v === true ? "" : v);
  for (const k of kids.flat()) if (k != null && k !== false) e.append(k);
  return e;
}

// mods("k-btn", "primary sm round") -> "k-btn k-btn-primary k-btn-sm k-btn-round". Words already starting with "k-" pass through.
export function mods(base, words) {
  const out = [base];
  for (const w of String(words || "").split(/\s+/).filter(Boolean)) out.push(w.startsWith("k-") ? w : base + "-" + w);
  return out.join(" ");
}

const ICONS = {
  plus: '<path d="M10 4v12M4 10h12"/>',
  minus: '<path d="M4 10h12"/>',
  edit: '<path d="M4 16l1-4 8-8 3 3-8 8-4 1z"/>',
  copy: '<rect x="7" y="7" width="9" height="9" rx="2"/><path d="M13 7V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v7a1 1 0 0 0 1 1h2"/>',
  check: '<path d="M4 10.5l4 4 8-9"/>',
  x: '<path d="M5 5l10 10M15 5L5 15"/>',
  play: '<path d="M6 4l10 6-10 6z"/>',
  pause: '<path d="M7 4v12M13 4v12"/>',
  stop: '<rect x="5" y="5" width="10" height="10" rx="1.5"/>',
  trash: '<path d="M4 6h12M8 6V4h4v2M6 6l1 10h6l1-10"/>',
  caret: '<path d="M5 8l5 5 5-5"/>',
  chevronRight: '<path d="M8 5l5 5-5 5"/>',
  chevronLeft: '<path d="M12 5l-5 5 5 5"/>',
  up: '<path d="M10 16V4M5 9l5-5 5 5"/>',
  down: '<path d="M10 4v12M5 11l5 5 5-5"/>',
  sun: '<circle cx="10" cy="10" r="3.5"/><path d="M10 2v2M10 16v2M2 10h2M16 10h2M4.3 4.3l1.4 1.4M14.3 14.3l1.4 1.4M4.3 15.7l1.4-1.4M14.3 5.7l1.4-1.4"/>',
  moon: '<path d="M16 12.5A6.5 6.5 0 0 1 7.5 4a6.5 6.5 0 1 0 8.5 8.5z"/>',
  search: '<circle cx="9" cy="9" r="5"/><path d="M13 13l4 4"/>',
  settings: '<path d="M8.8 3.9L8.9 1.9L11.1 1.9L11.2 3.9L13.4 4.8L15.0 3.5L16.5 5.0L15.2 6.6L16.1 8.8L18.1 8.9L18.1 11.1L16.1 11.2L15.2 13.4L16.5 15.0L15.0 16.5L13.4 15.2L11.2 16.1L11.1 18.1L8.9 18.1L8.8 16.1L6.6 15.2L5.0 16.5L3.5 15.0L4.8 13.4L3.9 11.2L1.9 11.1L1.9 8.9L3.9 8.8L4.8 6.6L3.5 5.0L5.0 3.5L6.6 4.8z"/><circle cx="10" cy="10" r="2.5"/>',
  more: '<circle cx="5" cy="10" r=".8"/><circle cx="10" cy="10" r=".8"/><circle cx="15" cy="10" r=".8"/>',
  menu: '<path d="M3 6h14M3 10h14M3 14h14"/>',
  refresh: '<path d="M16 10a6 6 0 1 1-1.8-4.3M16 4v3h-3"/>',
  undo: '<path d="M7 4L3 8l4 4M3 8h9a5 5 0 0 1 0 10H8"/>',
  download: '<path d="M10 3v10M6 9l4 4 4-4M4 16h12"/>',
  upload: '<path d="M10 14V4M6 8l4-4 4 4M4 16h12"/>',
  folder: '<path d="M3 6a1 1 0 0 1 1-1h4l2 2h6a1 1 0 0 1 1 1v7a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1z"/>',
  file: '<path d="M6 3h5l4 4v10H6z"/><path d="M11 3v4h4"/>',
  user: '<circle cx="10" cy="7" r="3"/><path d="M4 17c1-3 3.5-4.5 6-4.5s5 1.5 6 4.5"/>',
  bell: '<path d="M6 13V9a4 4 0 0 1 8 0v4l1.5 2h-11z"/><path d="M8.5 17h3"/>',
  info: '<circle cx="10" cy="10" r="7"/><path d="M10 9v4M10 6.5v.5"/>',
  warn: '<path d="M10 3l8 14H2z"/><path d="M10 8v4M10 14.5v.5"/>',
  star: '<path d="M10 2.5l2.3 4.7 5.2.8-3.8 3.6.9 5.2-4.6-2.4-4.6 2.4.9-5.2L2.5 8l5.2-.8z"/>',
  heart: '<path d="M10 16s-6-3.6-6-8a3.4 3.4 0 0 1 6-2.2A3.4 3.4 0 0 1 16 8c0 4.4-6 8-6 8z"/>',
  link: '<path d="M8.5 11.5l3-3M7 13l-1 1a2.8 2.8 0 0 1-4-4l3-3a2.8 2.8 0 0 1 4 0M13 7l1-1a2.8 2.8 0 0 1 4 4l-3 3a2.8 2.8 0 0 1-4 0"/>',
  external: '<path d="M11 4h5v5M16 4l-7 7M14 12v4H4V6h4"/>',
  calendar: '<rect x="3" y="4.5" width="14" height="12" rx="2"/><path d="M3 8.5h14M7 3v3M13 3v3"/>',
  today: '<rect x="3" y="4.5" width="14" height="12" rx="2"/><path d="M3 8.5h14M7 3v3M13 3v3"/><circle cx="10" cy="12.5" r="1.2" fill="currentColor"/>',
  clock: '<circle cx="10" cy="10" r="7"/><path d="M10 6v4l3 2"/>',
  filter: '<path d="M3 4h14l-5.5 6.5V16l-3-1.5v-4z"/>',
  chart: '<path d="M4 16V9M9 16V4M14 16v-5"/>',
  home: '<path d="M3 9l7-6 7 6v8H3z"/><path d="M8 17v-5h4v5"/>',
  maximize: '<rect x="4" y="4" width="12" height="12" rx="1.5"/>',
  restore: '<rect x="4" y="7" width="9" height="9" rx="1.5"/><path d="M7 7V5.5A1.5 1.5 0 0 1 8.5 4h6A1.5 1.5 0 0 1 16 5.5v6a1.5 1.5 0 0 1-1.5 1.5H13"/>',
  logout: '<path d="M8 4H4v12h4M12 6l4 4-4 4M16 10H8"/>',
  sidebar: '<rect x="3" y="3.5" width="14" height="13" rx="2"/><path d="M8 3.5v13"/>',
  upDown: '<path d="M6.5 7.5L10 4l3.5 3.5M6.5 12.5L10 16l3.5-3.5"/>',
  pin: '<path d="M10 17.5s-5.5-4.6-5.5-9a5.5 5.5 0 0 1 11 0c0 4.4-5.5 9-5.5 9z"/><circle cx="10" cy="8.5" r="2"/>',
  flask: '<path d="M7.5 3h5M8.5 3v5L4 15.5a1 1 0 0 0 .9 1.5h10.2a1 1 0 0 0 .9-1.5L11.5 8V3M6.3 12h7.4"/>',
  database: '<ellipse cx="10" cy="5" rx="6" ry="2.2"/><path d="M4 5v10c0 1.2 2.7 2.2 6 2.2s6-1 6-2.2V5M4 10c0 1.2 2.7 2.2 6 2.2s6-1 6-2.2"/>',
  clipboard: '<path d="M7.5 4H5.5a1 1 0 0 0-1 1v11a1 1 0 0 0 1 1h9a1 1 0 0 0 1-1V5a1 1 0 0 0-1-1h-2"/><rect x="7.5" y="2.5" width="5" height="3" rx="1"/><path d="M7.5 11.5l2 2 3.5-4"/>',
  sliders: '<path d="M3 5.5h8M15 5.5h2M3 14.5h2M9 14.5h8"/><circle cx="13" cy="5.5" r="2"/><circle cx="7" cy="14.5" r="2"/>',
  collapse: '<path d="M6 3.5l4 4 4-4M6 16.5l4-4 4 4"/>',
  wrap: '<path d="M3 4.5h14M3 10h11a2.75 2.75 0 0 1 0 5.5h-4M12 13.5l-2 2 2 2M3 15.5h3"/>',
  eye: '<path d="M2 10s3-5.5 8-5.5 8 5.5 8 5.5-3 5.5-8 5.5S2 10 2 10z"/><circle cx="10" cy="10" r="2.4"/>',
  eyeOff: '<path d="M2 10s3-5.5 8-5.5 8 5.5 8 5.5-3 5.5-8 5.5S2 10 2 10z"/><circle cx="10" cy="10" r="2.4"/><path d="M4 17L16 3"/>',
  target: '<circle cx="10" cy="10" r="5.5"/><circle cx="10" cy="10" r="1" fill="currentColor"/><path d="M10 2v3M10 15v3M2 10h3M15 10h3"/>',
  save: '<path d="M4 4h9.5L16 6.5V16H4z"/><path d="M7 4v3.5h5V4M6.5 16v-5h7v5"/>',
  palette: '<path d="M10 3a7 7 0 1 0 0 14c1.4 0 1.8-.9 1.4-1.9-.5-1.3.3-2.3 1.6-2.3h1.8c1.4 0 2.2-1 2.2-2.6C17 6 14 3 10 3z"/><path d="M6.5 10.5v.1M8 6.8v.1M12 6.6v.1"/>',
  layout: '<rect x="3" y="4" width="14" height="12" rx="1.5"/><path d="M8 4v12M8 9h9"/>',
  scroll: '<rect x="5" y="2.5" width="10" height="15" rx="1.5"/><path d="M10 6v7M7.8 11l2.2 2.2 2.2-2.2"/>',
  book: '<path d="M10 5.5v11"/><path d="M10 5.5C8 4 5.5 3.8 3 4v11c2.5-.2 5 0 7 1.5 2-1.5 4.5-1.7 7-1.5V4c-2.5-.2-5 0-7 1.5z"/>',
  print: '<path d="M6 7.500V3h8v4.500M6 14H3.500V7.500h13V14H14"/><path d="M6 12h8v5H6z"/>',
  speak: '<path d="M13 7.5a3.5 3.5 0 0 1 0 5M15.3 5a7 7 0 0 1 0 10"/><path d="M3 8v4h3l4 3.5v-11L6 8z"/>',
  diff: '<path d="M10 3v8M6 7h8M6 16h8"/>',
  fullscreen: '<path d="M4 8V4h4M12 4h4v4M16 12v4h-4M8 16H4v-4"/>',
  fit: '<path d="M11.5 4H16v4.500M16 4l-5 5M8.5 16H4v-4.500M4 16l5-5"/>',
  fitWidth: '<path d="M3 10h14M6 7l-3 3 3 3M14 7l3 3-3 3"/>',
  pan: '<path d="M6.5 16V4M3.5 7l3-3 3 3M13.5 4v12M10.5 13l3 3 3-3"/>',
  globe: '<circle cx="10" cy="10" r="7"/><path d="M3 10h14M10 3c2.5 2 3.2 4.5 3.2 7s-.7 5-3.2 7c-2.5-2-3.2-4.5-3.2-7S7.5 5 10 3z"/>',
  files: '<path d="M3 4.500h4M3 10h4M3 15.500h4M10 4.500h7M10 10h7M10 15.500h7"/>',
  branch: '<circle cx="6" cy="4.5" r="1.8"/><circle cx="6" cy="15.5" r="1.8"/><circle cx="14" cy="6.5" r="1.8"/><path d="M6 6.300v7.400M14 8.300c0 3-4 2.7-7 4.2"/>',
  tag: '<path d="M3 4v5.500l7.5 7.5 6-6L9 3.500H3.500z"/><path d="M6.5 7v.1"/>',
  letters: '<path d="M2.5 15L6.5 5l4 10M4 11.500h5"/><circle cx="14.5" cy="12.5" r="2.5"/><path d="M17 10v5"/>',
  scale: '<path d="M10 3v13M6 16.500h8M4 5.500h12M4 5.500l-2 5.500h4zM16 5.500L14 11h4z"/>',
  list: '<path d="M7 5h10M7 10h10M7 15h10M3.5 5v.1M3.5 10v.1M3.5 15v.1"/>',
  gridBig: '<rect x="3" y="3" width="14" height="14" rx="1.5"/><path d="M10 3v14M3 10h14"/>',
  gridSmall: '<rect x="3" y="3" width="14" height="14" rx="1.5"/><path d="M7.7 3v14M12.3 3v14M3 7.700h14M3 12.300h14"/>',
  text: '<path d="M5 3h7l3 3v11H5z"/><path d="M7.5 8.500h5M7.5 11h5M7.5 13.500h3"/>',
  code: '<path d="M7 6l-4 4 4 4M13 6l4 4-4 4"/>',
  image: '<rect x="3" y="4" width="14" height="12" rx="1.5"/><circle cx="7.3" cy="8" r="1.2"/><path d="M3.5 14.500l4-3.5 2.5 2 3-3 3.5 3.5"/>',
  media: '<rect x="3" y="4" width="14" height="12" rx="1.5"/><path d="M8.5 7.500v5l4-2.500z"/>',
};
export const iconNames = Object.keys(ICONS);
// Blank space left of each glyph's ink (half the stroke counted), in viewBox units of 20; measured from the rendered
// paths (tests/controls/icon_lead_test.py checks it). A button pulls a leading icon left by it (controls.css, --k-icon-lead).
const LEAD = Object.fromEntries(("plus:3.1 minus:3.1 edit:3.1 copy:3.1 check:3.1 x:4.1 play:5.1 pause:6.1 stop:4.1 trash:3.1 " +
  "caret:4.1 chevronRight:7.1 chevronLeft:6.1 up:4.1 down:4.1 sun:1.1 moon:2.6 search:3.1 settings:1 more:3.3 menu:2.1 " +
  "refresh:3.1 undo:2.1 download:3.1 upload:3.1 folder:2.1 file:5.1 user:3.1 bell:3.6 info:2.1 warn:1.1 star:1.6 heart:3.1 " +
  "link:0.3 external:3.1 calendar:2.1 today:2.1 clock:2.1 filter:2.1 chart:3.1 home:2.1 maximize:3.1 restore:3.1 logout:3.1 " +
  "sidebar:2.1 upDown:5.6 pin:3.6 flask:2.98 database:3.1 clipboard:3.6 sliders:2.1 " +
  "collapse:5.1 wrap:2.1 eye:1.1 eyeOff:1.1 target:1.1 save:3.1 palette:2.1 layout:2.1 scroll:4.1 book:2.1 print:2.6 speak:2.1 " +
  "diff:5.1 fullscreen:3.1 fit:3.1 fitWidth:2.1 pan:2.6 globe:2.1 files:2.1 branch:3.3 tag:2.1 letters:1.6 scale:1.1 " +
  "list:2.6 gridBig:2.1 gridSmall:2.1 text:4.1 code:2.1 image:2.1 media:2.1")
  .split(" ").map((p) => { const [k, v] = p.split(":"); return [k, +v]; }));
export function icon(name, cls) {
  const s = el("span", { className: "k-icon" + (cls ? " " + cls : "") });
  if (Object.hasOwn(LEAD, name)) s.style.setProperty("--k-icon-lead", LEAD[name]);
  s.innerHTML = '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (Object.hasOwn(ICONS, name) ? ICONS[name] : "") + "</svg>";
  return s;
}

// btn("primary sm round", "play", "Run", props) -> <button class="k-btn k-btn-primary k-btn-sm k-btn-round">
export function btn(variants, iconName, label, props) {
  return el("button", { type: "button", ...props, className: mods("k-btn", variants) + (props && props.className ? " " + props.className : "") },
    iconName ? icon(iconName) : null, label || null);
}
// iconBtn("flat", "trash", "Delete") -> square icon-only button with aria-label + tooltip
export function iconBtn(variants, iconName, label, props) {
  const { attrs, ...rest } = props || {};
  return btn("square " + (variants || ""), iconName, null, { ariaLabel: label, ...rest, attrs: { "data-tip": label, ...attrs } });
}
export function caret(open) {
  return icon("caret", "k-caret" + (open ? "" : " k-caret-closed"));
}

// fire(node, type, detail): the one way a control reports: a bubbling event that carries the value.
export const fire = (node, type, detail) => node.dispatchEvent(new CustomEvent(type, { bubbles: true, detail }));

// offSwitch(node, on): node.disabled for a control that is not a native input; aria-disabled holds the state.
export function offSwitch(node, on) {
  Object.defineProperty(node, "disabled", {
    get: () => node.getAttribute("aria-disabled") === "true",
    set: (v) => (v ? node.setAttribute("aria-disabled", "true") : node.removeAttribute("aria-disabled")),
  });
  node.disabled = on;
}

// focusInput(root): focuses the first text field inside root; returns whether one was found.
export function focusInput(root) {
  const f = root.querySelector('textarea:not(:disabled), input:not(:disabled):not([type="hidden"]):not([type="checkbox"]):not([type="radio"]):not([type="button"]):not([type="submit"]):not([type="range"]):not([type="file"]):not([type="color"])');
  if (f) f.focus({ preventScroll: true });
  return !!f;
}

// closeOutside(root, close): a click on the dimmed area calls close. root is a modal <dialog> or a full-screen layer.
// The press must start there too, so dragging a text selection out of the box keeps it open.
export function closeOutside(root, close) {
  const outside = (e) => {
    if (e.target !== root) return false;
    if (root.tagName !== "DIALOG") return true;
    const r = root.getBoundingClientRect(); // a dialog's own padding also targets it
    return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
  };
  let pressed = false;
  root.addEventListener("pointerdown", (e) => { pressed = outside(e); });
  root.addEventListener("click", (e) => { if (pressed && outside(e)) close(); pressed = false; });
}

// busy(button, promise): shows the button's loading state until the promise settles; blocks repeat mouse & keyboard clicks.
const busyCount = new WeakMap();
const blockBusy = (e) => { if (e.currentTarget.getAttribute("aria-busy") === "true") { e.preventDefault(); e.stopImmediatePropagation(); } };
export async function busy(button, promise) {
  const n = (busyCount.get(button) || 0) + 1;
  busyCount.set(button, n);
  if (n === 1) {
    button.setAttribute("aria-busy", "true");
    button.addEventListener("click", blockBusy, true);
  }
  try { return await promise; } finally {
    const left = (busyCount.get(button) || 1) - 1;
    if (left <= 0) {
      busyCount.delete(button);
      button.removeAttribute("aria-busy");
      button.removeEventListener("click", blockBusy, true);
    } else busyCount.set(button, left);
  }
}

// clamp: v kept in [lo, hi]; lo wins when lo > hi (a box larger than its room keeps its start edge).
export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
// topLayer: the popover API exists, so a floating node can use popover and rise to the top layer.
export const topLayer = typeof HTMLElement !== "undefined" && !!HTMLElement.prototype.showPopover;
