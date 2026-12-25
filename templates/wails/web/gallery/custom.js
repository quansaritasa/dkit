// Gallery demo: right-column panel that drives kit.custom (overrides on top of any skin). Unset colours show the skin's value.
import * as kit from "/kit/kit.js";
import ColorPicker from "/kit/color/color-picker.js";

const { el, btn } = kit;
// [key, name, token, property the probe reads it through]; a string entry starts a group
const COLORS = [
  ["accent", "Accent", "--k-accent", "color"],
  ["text", "Text", "--k-text", "color"],
  ["head", "Heading text", "--k-ink", "color"],
  ["bg", "Background", "--k-bg", "background-color"],
  ["panel", "Panel background", "--k-surface", "background-color"],
  ["line", "Border colour", "--k-border", "border-top-color"],
  "Table", // the --k-tbl-* tokens live on .k-table: the probe sits in one
  ["thtext", "Header text", "--k-tbl-th-text", "color"],
  ["thbg", "Header background", "--k-tbl-th-bg", "background-color"],
  ["rowtext", "Row text", "--k-tbl-text", "color"],
  ["rowbg", "Row background", "--k-tbl-row-bg", "background-color"],
  ["altbg", "Alternate row", "--k-tbl-alt-bg", "background-color"],
  ["hovtext", "Hover text", "--k-tbl-hover-text", "color"],
  ["hovbg", "Hover background", "--k-tbl-hover-bg", "background-color"],
  ["seltext", "Selected text", "--k-tbl-sel-text", "color"],
  ["selbg", "Selected background", "--k-tbl-sel-bg", "background-color"],
  "Selected item", // k-sel-* styles: one line colour, the fill and glow mix from it
  ["sel", "Line colour", "--k-sel-color, var(--k-accent)", "color"],
];
// k-sel-* on <html> restyles every selected list, sidebar, tree and grid row; the gallery keeps the pick
const SEL_STYLES = [["", "Skin's own"], ["k-sel", "Bare"], ["k-sel-corners", "Corners"], ["k-sel-glow", "Outer glow"], ["k-sel-inglow", "Inner glow"],
  ["k-sel-bar", "Edge bar"], ["k-sel-solid", "Solid"], ["k-sel-underline", "Underline"], ["k-sel-dot", "Dot"]];
// [key, name, min, max, step, format]; the skin default comes from skinDefaults()
const px = (v) => `${+(+v).toFixed(2)}px`, times = (v) => `${+(+v).toFixed(2)}×`, pct = (v) => `${Math.round(v * 100)}%`;
const RANGES = [
  ["bw", "Border width", 0, 4, 1, px],
  ["depth", "Shadow depth", 0, 10, 1, px],
  ["radius", "Corner radius", 0, 3, .25, times],
  ["scale", "Text size", .85, 1.25, .05, pct],
];

// Resolve a token (light-dark(), color-mix(), color(srgb ...)) to #rrggbb: probe element for the value, 1px canvas to read it.
const probe = el("span"), probeBox = el("div", { className: "k-table", hidden: true }, probe);
const ctx = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
function hexOf(token, prop) {
  probe.style.cssText = `${prop === "border-top-color" ? "border-top:1px solid;" : ""}${prop}: var(${token})`;
  const css = getComputedStyle(probe);
  ctx.fillStyle = getComputedStyle(document.documentElement).getPropertyValue("--k-surface").trim() || "#fff"; // see-through colours read as drawn on a panel
  ctx.fillRect(0, 0, 1, 1);
  ctx.fillStyle = css[prop.replace(/-(\w)/g, (_, c) => c.toUpperCase())];
  ctx.fillRect(0, 0, 1, 1);
  const [r, g, b] = ctx.getImageData(0, 0, 1, 1).data;
  return "#" + [r, g, b].map((n) => n.toString(16).padStart(2, "0")).join("");
}

// The skin's own accent var (--k-geo-c, --k-soft-c ...) when it has one, else the theme's.
function skinAccent() {
  const skin = document.documentElement.dataset.skin;
  const own = skin && getComputedStyle(document.documentElement).getPropertyValue(`--k-${skin}-c`).trim();
  return own ? `--k-${skin}-c` : "--k-accent";
}

// Largest y offset among the layers of a computed box-shadow (the depth scale's unit).
function shadowY(v) {
  if (!v || v === "none") return 0;
  return Math.max(0, ...v.split(/,(?![^(]*\))/).map((l) => parseFloat((l.replace(/[a-z-]+\([^)]*\)/gi, "").match(/-?[\d.]+px/g) || [])[1]) || 0));
}

// The skin's own values: data-k-custom is lifted for one synchronous read, so overrides do not leak in.
function skinDefaults() {
  const h = document.documentElement, on = h.dataset.kCustom;
  if (on !== undefined) delete h.dataset.kCustom;
  const d = {};
  for (const [key, , token, prop] of COLORS.filter(Array.isArray)) d[key] = hexOf(key === "accent" ? skinAccent() : token, prop);
  probe.style.cssText = "border-top: var(--k-bw) solid; border-radius: var(--k-r); box-shadow: var(--k-shadow-sm)";
  const cs = getComputedStyle(probe);
  d.bw = parseFloat(cs.borderTopWidth) || 0;
  d.depth = shadowY(cs.boxShadow);
  d.radius = Math.round(parseFloat(cs.borderTopLeftRadius) / (parseFloat(getComputedStyle(h).fontSize) * .5) * 100) / 100; // 1× = .5rem
  d.scale = 1;
  if (on !== undefined) h.dataset.kCustom = on;
  return d;
}

export function customPanel() {
  const rows = [];
  const refresh = () => { const d = skinDefaults(); for (const r of rows) r.sync(d); };
  const defNote = () => el("small", { className: "g-cu-def" });
  const clearBtn = (key) => btn("xs flat square", "x", null, { ariaLabel: "Use the skin's value", title: "Use the skin's value", onclick: () => kit.custom.set({ [key]: null }) });

  const selStyle = el("select", { className: "k-select k-select-sm", ariaLabel: "Selected style" },
    ...SEL_STYLES.map(([v, t]) => el("option", { value: v, textContent: t })));
  const applySel = (v) => { for (const [c] of SEL_STYLES) if (c) document.documentElement.classList.toggle(c, c === v); };
  selStyle.value = localStorage.getItem("gallery-sel") || ""; applySel(selStyle.value);
  selStyle.onchange = () => { localStorage.setItem("gallery-sel", selStyle.value); applySel(selStyle.value); };
  const selRow = { sync() {}, node: el("label", { className: "g-cu-row" }, el("span", {}, "Style"), selStyle) };

  for (const c of COLORS) {
    if (!Array.isArray(c)) { rows.push({ sync() {}, node: el("h3", { className: "k-label g-cu-group", textContent: c }) }); continue; }
    const [key, name] = c;
    // the kit color-picker pack: one trigger square per row; built on the first sync so its ↺ resets to the skin's value
    const host = el("div", { className: "g-cu-pick" });
    let picker = null, syncing = false;
    const clear = clearBtn(key);
    const def = defNote();
    rows.push({ sync: (d) => {
      const v = kit.custom.get()[key];
      if (!picker) picker = new ColorPicker({
        triggers: host, slots: [{ id: key, label: name }], initialColors: { [key]: d[key] },
        labels: { triggersLabel: name, triggers: { [key]: name } },
        onChange: (c) => { if (!syncing) kit.custom.set({ [key]: c[key] }); },
      });
      syncing = true; picker.setColors({ [key]: v ?? d[key] }); syncing = false;
      clear.hidden = v === undefined; def.textContent = `skin ${d[key]}`;
    } });
    rows.at(-1).node = el("div", { className: "g-cu-row" }, el("span", {}, name, def), el("span", { className: "k-row k-gap-1" }, clear, host));
    if (key === "sel") rows.push(selRow);
  }
  for (const [key, name, min, max, step, fmt] of RANGES) {
    const input = el("input", { type: "range", className: "k-range", min, max, step, ariaLabel: name });
    const out = el("output", { className: "g-cu-out" });
    input.oninput = () => kit.custom.set({ [key]: input.value });
    const clear = clearBtn(key);
    const def = defNote();
    rows.push({ sync: (d) => {
      const v = kit.custom.get()[key], cur = v ?? d[key];
      input.value = Math.min(max, Math.max(min, cur)); out.textContent = fmt(cur); clear.hidden = v === undefined;
      def.textContent = `skin ${fmt(d[key])}`; out.classList.toggle("g-cu-set", v !== undefined);
      input.style.setProperty("--k-range-pct", ((input.value - min) / (max - min)) * 100 + "%"); // kit range fill
    } });
    rows.at(-1).node = el("div", { className: "g-cu-range" },
      el("label", { className: "g-cu-row" }, el("span", {}, name, def), el("span", { className: "k-row k-gap-1" }, clear, out)),
      el("div", { className: "g-cu-track" }, el("span", { className: "g-cu-end", textContent: fmt(min) }), input, el("span", { className: "g-cu-end", textContent: fmt(max) })));
  }

  const copy = btn("sm", "copy", "Copy CSS", { onclick: async () => {
    const css = kit.custom.css();
    if (!css) { kit.toast("Nothing customised yet", "info"); return; }
    try { await navigator.clipboard.writeText(css); kit.toast("CSS copied", "success"); } catch { kit.toast("Copy failed", "danger"); }
  } });
  const reset = btn("sm flat danger", "refresh", "Reset", { onclick: () => kit.custom.reset() });

  const panel = el("aside", { className: "g-custom k-card", ariaLabel: "Customize skin" },
    el("h2", { className: "k-h3", textContent: "Customize" }),
    el("p", { className: "k-muted k-small", textContent: "Overrides apply on top of any skin and theme (kit.custom). Grey text is the skin's own value; × goes back to it." }),
    probeBox, ...rows.map((r) => r.node),
    el("div", { className: "k-row k-gap-2 k-wrap" }, copy, reset));

  document.addEventListener("kit:custom", refresh);
  document.addEventListener("kit:theme", refresh);
  new MutationObserver(refresh).observe(document.documentElement, { attributes: true, attributeFilter: ["data-skin", "data-theme"] });
  requestAnimationFrame(refresh);
  return panel;
}
