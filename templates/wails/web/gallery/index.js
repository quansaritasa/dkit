// Gallery: every kit control, its variants, states and effects, plus charts. Open /gallery.html.
import * as kit from "/kit/kit.js";
import { shellDemo } from "./widgets/shell.js";
import { tabbarDemo } from "./widgets/tabbar.js";
import { filterDemo } from "./filter.js";
import { themePicker } from "./frame/theme.js";
import { hudDemo } from "./widgets/hud.js";
import { odometerDemo } from "./widgets/odometer.js";
import { skeletonDemo } from "./widgets/skeleton.js";
import { emptyStateDemo } from "./widgets/emptystate.js";
import { layoutDemo } from "./forms/layout.js";
import { customPanel } from "./custom.js";
import { chromeDemos, composerDemos, popupDemos } from "./popups.js";
import { chatSections } from "./chat.js";
import { displaySection } from "./display.js";

const { el, btn, iconBtn, icon } = kit;
const $ = (id) => document.getElementById(id);
const INTENTS = ["primary", "success", "warn", "danger", "info", "neutral"];

const section = (title, ...kids) => el("section", { className: "k-card g-sec k-enter" }, el("h2", { className: "k-h2", textContent: title }), ...kids);
// name is "Plain name|code name": both stay visible, so Ctrl+F finds either
const label = (name) => el("span", { className: "g-name" }, ...name.split("|").map((t, i) => el(i ? "code" : "b", { textContent: t })));
const row = (name, ...kids) => el("div", { className: "k-row k-wrap k-gap-2", style: "margin:6px 0" }, label(name), ...kids);
const html = (s) => { const t = document.createElement("template"); t.innerHTML = s.trim(); return t.content; };

const inspectBtn = btn("sm soft primary", "search", "Inspect", {
  id: "demo-inspect",
  attrs: { "data-tip": "Toggle UI Inspector (Ctrl/Cmd + Shift + , or Ctrl/Cmd + \\)", "data-tip-pos": "bottom", "data-inspect-toggle": "", "aria-pressed": "false" },
  onclick: () => window.UIInspector && window.UIInspector.toggle(),
});
kit.inspector({
  ignore: ["[data-inspect-toggle]"],
  onToggle: (on) => document.querySelectorAll("[data-inspect-toggle]").forEach((b) => b.setAttribute("aria-pressed", String(!!on))),
});
$("custom-col").append(customPanel());
$("nav-end").append(inspectBtn, $("skin-select").closest("label"), themePicker(), kit.theme.button({ id: "theme-toggle" }), kit.avatar({ name: "Ada Lovelace", presence: "online", size: "sm" }));

// ---------- Buttons ----------
const loading = btn("primary", "refresh", "Save");
loading.onclick = () => kit.busy(loading, new Promise((r) => setTimeout(r, 1500))).then(() => kit.toast("Saved", "success"));
const dd = btn("", "caret", "Actions", { id: "demo-dropdown" });
kit.dropdown(dd, [{ title: "File" }, { label: "Your account", value: "acct", icon: "user", badge: "Not signed in", feature: true, sub: [{ label: "Sign in", value: "signin", icon: "user" }, { label: "Create account", value: "signup", icon: "plus" }, { sep: true }, { label: "Manage account", value: "manage", icon: "settings" }] }, { label: "Open", value: "open", icon: "folder", hint: "⌘O" }, { label: "History", value: "hist", icon: "clock", sub: [{ title: "Recent" }, { label: "Run #128", value: "r128", icon: "file" }, { label: "Run #127", value: "r127", icon: "file" }, { label: "Run #126", value: "r126", icon: "file" }, { sep: true }, { label: "Show full history", value: "history", icon: "clock", hint: "⌘Y" }, { label: "Clear history…", value: "clear", icon: "trash", danger: true }] }, { label: "Help", value: "help", icon: "info", sub: [{ label: "About the app", value: "about", icon: "info" }, { label: "What's new", value: "new", icon: "star" }, { label: "Help center", value: "center", icon: "link", hint: "⇧⌘/" }, { sep: true }, { label: "Report an issue…", value: "report", icon: "warn", hint: "⌥⇧⌘I" }] }, { label: "Duplicate", value: "dup", icon: "copy" }, { sep: true }, { label: "Delete", value: "del", icon: "trash", danger: true }, { label: "Disabled", value: "x", disabled: true }], (v) => kit.toast("Picked " + v));
const ctx = el("div", { className: "k-doc", id: "demo-context", textContent: "Right-click here for a context menu", style: "padding:18px;text-align:center" });
kit.contextMenu(ctx, [{ label: "Copy", value: "copy", icon: "copy" }, { label: "Rename", value: "rename", icon: "edit" }, { sep: true }, { label: "Delete", value: "delete", icon: "trash", danger: true }], (v) => kit.toast("Context: " + v), { title: "demo-context · 1 item" });
const seg = html('<div class="k-seg" id="demo-seg"><button class="k-seg-item" aria-pressed="true" data-value="day">Day</button><button class="k-seg-item" aria-pressed="false" data-value="week">Week</button><button class="k-seg-item" aria-pressed="false" data-value="month">Month</button></div>').firstChild;
seg.addEventListener("change", (e) => kit.toast("Range: " + e.detail));
const swap = el("button", { className: "k-swap k-btn k-btn-square", id: "demo-swap", ariaLabel: "Play / pause", attrs: { "aria-pressed": "false" } }, icon("play", "k-swap-off"), icon("pause", "k-swap-on"));

$("sections").append(section("Buttons",
  row("Button|k-btn", btn("", null, "Default"), btn("", "plus", "With icon"), btn("", null, "Disabled", { disabled: true })),
  row("Solid button|k-btn-<intent>", ...INTENTS.map((i) => btn(i, null, i))),
  row("Outline button|k-btn-outline", ...INTENTS.map((i) => btn(i + " outline", null, i))),
  row("Soft button|k-btn-soft", ...INTENTS.map((i) => btn(i + " soft", null, i))),
  row("Flat button|k-btn-flat", btn("flat", null, "flat"), ...INTENTS.slice(0, 5).map((i) => btn(i + " flat", null, i))),
  row("Link button|k-btn-link", btn("link", null, "Link button")),
  row("Button sizes|k-btn-xs sm lg xl", btn("primary xs", null, "xs"), btn("primary sm", null, "sm"), btn("primary", null, "default"), btn("primary lg", null, "lg"), btn("primary xl", null, "xl")),
  row("Pill button|k-btn-round", btn("primary round", "plus", "Pill"), btn("outline round", null, "Outline pill"), btn("soft success round", "check", "Done")),
  row("Circle button|k-btn-circle", btn("primary circle", "plus", null, { ariaLabel: "Add" }), btn("circle", "edit", null, { ariaLabel: "Edit" }), btn("danger soft circle", "trash", null, { ariaLabel: "Delete" }), btn("circle lg", "settings", null, { ariaLabel: "Settings" })),
  row("Icon button|kit.iconBtn · k-btn-square", iconBtn("", "search", "Search"), iconBtn("flat", "more", "More"), iconBtn("primary", "download", "Download"), iconBtn("outline danger", "trash", "Delete"), iconBtn("sm", "x", "Close")),
  row("Full-width button|k-btn-block", el("div", { style: "width:260px" }, btn("primary block", null, "Full width"))),
  row("Toggle button|k-btn-toggle [aria-pressed]", btn("toggle", "star", "Star", { id: "demo-toggle", attrs: { "aria-pressed": "false" } }), btn("toggle success", "check", "Approved", { attrs: { "aria-pressed": "true" } })),
  row("Loading button|kit.busy() [aria-busy]", loading, btn("outline", null, "Loading", { attrs: { "aria-busy": "true" } })),
  row("Button group|k-join", html('<div class="k-join"><button class="k-btn">Left</button><button class="k-btn">Middle</button><button class="k-btn">Right</button></div>')),
  row("Segmented control|k-seg", seg),
  row("Swap icon button|k-swap", swap),
  row("Dropdown menu popup|kit.dropdown · kit.menu", dd),
  row("Right-click menu popup|kit.contextMenu", ctx),
));

// ---------- Effects ----------
$("sections").append(section("Effects (k-fx-*)",
  el("p", { className: "k-muted k-small", textContent: "Effects only set --k-fx-* tokens, so they combine. A theme sets defaults the same way: [data-theme=x] .k-btn { --k-fx-ripple: 1 }." }),
  row("Default effect|k-btn", btn("primary", null, "Press me")),
  row("Toast position, stack limit|kit.toast.config({ position, max })", ...["top-left", "top-center", "top-right", "bottom-left", "bottom-center", "bottom-right"].map((p) => btn("outline sm", null, p, { onclick: () => { kit.toast.config({ position: p }); kit.toast(p, "info", 2000); } })),
    ...[2, 5].map((n) => btn("outline sm", null, "max " + n + " x7", { onclick: () => { kit.toast.config({ max: n }); for (let i = 1; i <= 7; i++) kit.toast("Toast " + i, "info", 6000); } }))),
  row("Lift effect|k-fx-lift", btn("primary k-fx-lift", null, "Lift"), el("div", { className: "k-card k-pad k-fx-lift", textContent: "Card lift" })),
  row("List item hover|k-item · k-item-raise · k-item-slide · k-item-raise-left", ...[["", "Colour only (default)"], ["k-item-raise", "Raise"], ["k-item-slide", "Slide right"], ["k-item-raise-left", "Raise + left"]].map(([c, t]) => el("button", { className: ("k-item " + c).trim(), style: "width:12rem", textContent: t }))),
  row("Press effect|k-fx-press", btn("k-fx-press", null, "Deep press")),
  row("Ripple effect|k-fx-ripple", btn("primary k-fx-ripple", null, "Ripple", { id: "demo-ripple" }), btn("outline k-fx-ripple", null, "Ripple outline")),
  row("Glow effect|k-fx-glow", btn("k-fx-glow", null, "Glow on hover")),
  row("Selected style|k-sel · -corners · -glow · -inglow · -bar · -solid · -underline · -dot · --k-sel-color", ...[["k-sel", "", "Bare"], ["k-sel-corners", "", "Corners"], ["k-sel-glow", "", "Outer glow"], ["k-sel-inglow", "", "Inner glow"], ["k-sel-bar", "", "Edge bar"], ["k-sel-solid", "", "Solid"], ["k-sel-underline", "", "Underline"], ["k-sel-dot", "", "Dot"], ["k-sel-corners", "#e11d48", "Corners + --k-sel-color"]].map(([c, col, cap]) => html(
    `<div class="k-stack k-gap-1"><small class="k-small k-muted">${cap}</small><div class="k-sidenav ${c}" style="width:11rem;padding:.5rem${col ? ";--k-sel-color:" + col : ""}"><a class="k-sidenav-item">npm-test.log</a><a class="k-sidenav-item" aria-current="page">work.md</a><a class="k-sidenav-item">build.sh</a></div></div>`))),
  row("Pulse / shine / bounce|k-fx-pulse shine bounce", btn("primary round k-fx-pulse", null, "Pulse"), btn("success k-fx-shine", null, "Shine"), el("span", { className: "k-badge k-fx-bounce", textContent: "3" })),
  row("Combined effects|k-fx-lift k-fx-ripple", btn("info k-fx-lift k-fx-ripple", null, "Combined")),
  row("No effect|k-fx-none", btn("primary k-fx-none", null, "No effects", { id: "demo-fx-none" })),
));

// ---------- Inputs ----------
const combo1 = kit.combobox({ options: ["Hanoi", "Ho Chi Minh City", "Da Nang", "Hue", "Can Tho"], placeholder: "City", onChange: (v) => kit.toast("City: " + v) });
combo1.id = "demo-combo";
const combo2 = kit.combochip({ options: ["Go", "Rust", "C#", "TypeScript", "Python", "Kotlin"], value: ["Go", "C#"], placeholder: "Languages" });
combo2.id = "demo-combo-multi";
const date1 = kit.datepicker({ placeholder: "Pick a date", value: "2026-12-03", disabled: [["2026-12-24", "2026-12-26"], "2026-12-31"], onChange: (v) => kit.toast("Date: " + v) });
date1.id = "demo-datepicker";
const cal1 = kit.calendar({ value: "2026-12-03", disabled: [["2026-12-24", "2026-12-26"]] });
cal1.id = "demo-calendar";
const range1 = kit.daterange({ value: ["2026-12-07", "2026-12-11"], min: "2026-12-01", disabled: [["2026-12-24", "2026-12-26"]], onChange: (v) => kit.toast("Range: " + v.join(" to ")) });
range1.id = "demo-daterange";
const rate = kit.rating({ value: 3, onChange: (v) => kit.toast("Rated " + v) });
rate.id = "demo-rating";
const checks = (cls) => INTENTS.slice(0, 5).map((i, n) => el("input", { type: cls === "k-radio" ? "radio" : "checkbox", name: cls === "k-radio" ? "rg" : undefined, className: cls + " " + cls + "-" + i, checked: n < 3, ariaLabel: i }));
const indet = el("input", { type: "checkbox", className: "k-check", ariaLabel: "Indeterminate" });
indet.indeterminate = true;

$("sections").append(section("Inputs",
  el("div", { className: "k-grid k-cols-3" },
    el("label", { className: "k-field" }, el("span", { className: "k-field-label", innerHTML: 'Text input <span class="k-req">*</span> (k-input)' }), el("input", { className: "k-input", placeholder: "Ada Lovelace" }), el("span", { className: "k-field-hint", textContent: "k-field + k-field-label + k-field-hint" })),
    el("label", { className: "k-field" }, el("span", { className: "k-field-label", textContent: "Invalid input (k-field-error)" }), el("input", { className: "k-input", value: "not-an-email", attrs: { "aria-invalid": "true" } }), el("span", { className: "k-field-error", textContent: "Enter a valid email ([aria-invalid])" })),
    el("label", { className: "k-field" }, el("span", { className: "k-field-label", textContent: "Disabled input (k-input)" }), el("input", { className: "k-input", value: "Read only", disabled: true })),
    el("label", { className: "k-field" }, el("span", { className: "k-field-label", textContent: "Input group (k-input-group)" }), html('<div class="k-input-group"><span class="k-input-addon">https://</span><input class="k-input" placeholder="example.com"><button class="k-btn k-btn-primary">Go</button></div>')),
    el("label", { className: "k-field" }, el("span", { className: "k-field-label", textContent: "Search input with icon (k-input-icon)" }), el("span", { className: "k-input-icon" }, icon("search"), el("input", { className: "k-input", type: "search", placeholder: "Search…" }))),
    el("label", { className: "k-field" }, el("span", { className: "k-field-label", textContent: "Input sizes (k-input-sm, k-input-lg)" }), el("div", { className: "k-row" }, el("input", { className: "k-input k-input-sm", placeholder: "sm" }), el("input", { className: "k-input k-input-lg", placeholder: "lg" }))),
    el("label", { className: "k-field" }, el("span", { className: "k-field-label", textContent: "Select (k-select)" }), html('<select class="k-select"><option>Light</option><option>Dark</option><option>System</option></select>')),
    el("div", { className: "k-field" }, el("span", { className: "k-field-label", textContent: "Combobox / searchable select (kit.combobox)" }), combo1),
    el("div", { className: "k-field" }, el("span", { className: "k-field-label", textContent: "Combochip / multi-select (kit.combochip)" }), combo2),
    el("div", { className: "k-field" }, el("span", { className: "k-field-label", textContent: "Datepicker popup (kit.datepicker; disabled: Dec 24-26, 31)" }), date1),
    el("div", { className: "k-field" }, el("span", { className: "k-field-label", textContent: "Date range popup (kit.daterange)" }), range1),
    el("div", { className: "k-field" }, el("span", { className: "k-field-label", textContent: "Calendar (kit.calendar; disabled: Dec 24-26)" }), cal1),
    el("label", { className: "k-field" }, el("span", { className: "k-field-label", textContent: "Native date / time (k-input)" }), el("div", { className: "k-row" }, el("input", { className: "k-input", type: "date" }), el("input", { className: "k-input", type: "time" }))),
    el("label", { className: "k-field" }, el("span", { className: "k-field-label", textContent: "Textarea (k-textarea)" }), el("textarea", { className: "k-textarea", placeholder: "Notes…" })),
    el("label", { className: "k-field" }, el("span", { className: "k-field-label", textContent: "File input, drag & drop (k-file)" }), el("input", { className: "k-file", type: "file" })),
  ),
  row("Checkbox|k-check", ...checks("k-check"), indet, el("input", { type: "checkbox", className: "k-check", disabled: true, ariaLabel: "disabled" }), el("input", { type: "checkbox", className: "k-check k-check-lg", checked: true, ariaLabel: "lg" })),
  row("Radio button|k-radio", ...checks("k-radio")),
  row("Toggle switch|k-switch", el("input", { type: "checkbox", role: "switch", className: "k-switch", checked: true, id: "demo-switch", ariaLabel: "on" }), el("input", { type: "checkbox", role: "switch", className: "k-switch k-switch-success", checked: true, ariaLabel: "success" }), el("input", { type: "checkbox", role: "switch", className: "k-switch k-switch-sm", ariaLabel: "sm" }), el("input", { type: "checkbox", role: "switch", className: "k-switch k-switch-lg k-switch-danger", checked: true, ariaLabel: "lg" }), el("input", { type: "checkbox", role: "switch", className: "k-switch", disabled: true, ariaLabel: "disabled" })),
  row("Labelled choice|k-choice", html('<label class="k-choice"><input type="checkbox" class="k-check" checked> Remember me</label>'), html('<label class="k-choice"><input type="radio" class="k-radio" name="pl" checked> Monthly</label>'), html('<label class="k-choice"><input type="radio" class="k-radio" name="pl"> Yearly</label>'), html('<label class="k-choice"><input type="checkbox" role="switch" class="k-switch"> Notifications</label>')),
  row("Slider|k-range", el("input", { type: "range", className: "k-range", value: 35, style: "width:220px", id: "demo-range", ariaLabel: "Volume" }), el("input", { type: "range", className: "k-range k-range-success", value: 70, style: "width:220px", ariaLabel: "Level" })),
  row("Star rating|kit.rating · k-rating", rate, kit.rating({ value: 4, size: "sm" }), kit.rating({ value: 2, size: "lg" })),
  ...composerDemos(row),
  html('<fieldset class="k-group"><legend>Group (k-group)</legend><div class="k-grid k-cols-2"><input class="k-input" placeholder="First"><input class="k-input" placeholder="Last"></div></fieldset>'),
));

$("sections").append(layoutDemo());
$("sections").append(displaySection({ section, row, html, INTENTS }));

// ---------- Overlays ----------
const pop = btn("", "filter", "Popover", { id: "demo-popover" });
pop.onclick = () => { const close = kit.popover(pop, el("div", { className: "k-stack" }, el("span", { className: "k-label", textContent: "Filter" }), el("label", { className: "k-choice" }, el("input", { type: "checkbox", className: "k-check", checked: true }), "Open only"), btn("primary sm", null, "Apply", { onclick: () => close() }))); };
$("sections").append(section("Filter panel (kit.filter)", filterDemo()));
$("sections").append(section("App shell: navbar + sidebar", row("Collapsible sidebar|kit.sidebar · k-sidebar-end · k-navbar", el("span", { className: "g-name", textContent: "The menu icon folds the start sidebar to a rail; the sidebar icon in the bar folds the end one" })), shellDemo(),
  row("Full-page app|k-shell-page · k-sidebar-flush · k-sidenav-group", el("a", { className: "k-btn", id: "demo-full-page", href: "gallery-app.html", textContent: "Open the full page" }))));
$("sections").append(section("Document tabs", row("Tab bar|kit.tabbar · k-tabbar · k-tabbar-v", el("span", { className: "g-name", textContent: "Drag a tab along a bar or onto the other; arrows, Enter, Delete, Shift+F10 and Mod+Shift+arrow work on a focused tab" })), tabbarDemo()));
$("sections").append(section("Overlays",
  row("Dialog popup (modal)|kit.dialog", btn("", null, "Dialog", { id: "demo-dialog", onclick: async () => { const v = await kit.dialog({ title: "Export", body: "Choose a format.", buttons: [{ label: "Cancel", value: null }, { label: "CSV", value: "csv" }, { label: "Excel", value: "xlsx", variants: "primary" }] }); if (v) kit.toast("Export " + v, "success"); } })),
  row("Confirm popup|kit.confirm", btn("danger outline", "trash", "Confirm delete", { onclick: async () => kit.toast((await kit.confirm("Delete 3 items?", { ok: "Delete", danger: true })) ? "Deleted" : "Kept", "warn") })),
  row("Toast popup|kit.toast", ...["info", "success", "warn", "danger"].map((i) => btn(i + " soft", null, i, { onclick: () => kit.toast("A " + i + " toast", i) }))),
  row("Drawer / side panel popup|kit.drawer", btn("", "menu", "Left drawer", { id: "demo-drawer", onclick: () => kit.drawer({ title: "Navigation", body: html('<nav class="k-sidenav"><a class="k-sidenav-item" aria-current="page">Dashboard</a><a class="k-sidenav-item">Runs</a><a class="k-sidenav-item">Settings</a></nav>') }) }),
    btn("", "settings", "Right drawer", { onclick: () => kit.drawer({ title: "Settings", side: "right", body: el("div", { className: "k-stack" }, el("label", { className: "k-choice" }, el("input", { type: "checkbox", role: "switch", className: "k-switch", checked: true }), "Auto refresh")) }) })),
  row("Settings popup (window)|kit.settings", btn("", "settings", "Settings window", { id: "demo-settings", onclick: () => demoSettings() }), btn("", "settings", "Dense settings", { onclick: () => demoSettings({ dense: true }) })),
  row("Window popup|kit.win", btn("", "file", "Plain window", { onclick: () => kit.win({ title: "Plain window", body: "Drag the header, resize the corner, toggle maximize, close with X or Esc.", modal: false }) })),
  row("Popover popup|kit.popover", pop),
  ...popupDemos(row),
  ...chromeDemos(row),
  row("Floating action button|k-fab", btn("primary k-fab", "plus", null, { ariaLabel: "New", style: "position:static" })),
));

$("sections").append(...chatSections());

// ---------- Charts ----------
const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const chartBox = (title, id) => el("div", { className: "k-card k-pad-lg k-stack" }, el("div", { className: "k-h3", textContent: title }), el("div", { className: "g-chart", id }));
$("sections").append(section("Charts (kit.chart)",
  el("div", { className: "k-grid k-cols-2" },
    chartBox("Line chart (type: line)", "c-line"), chartBox("Area chart (type: area)", "c-area"),
    chartBox("Grouped bar chart (type: bar)", "c-bar"), chartBox("Stacked bar chart (type: stacked)", "c-stacked"),
    chartBox("Horizontal bar chart (type: hbar)", "c-hbar"), chartBox("Donut chart (type: donut)", "c-donut"),
    chartBox("Pie chart (type: pie)", "c-pie"), chartBox("Scatter chart (type: scatter)", "c-scatter"),
  ),
));
const money = (v) => "$" + kit.fmtNum(v);
kit.chart("#c-line", { type: "line", labels: months, series: [{ name: "Revenue", data: [12, 15, 14, 18, 22, 21, 25, 27, 26, 30, 33, 36] }, { name: "Cost", data: [8, 9, 10, 10, 12, 13, 13, 15, 16, 17, 18, 19] }, { name: "Profit", data: [4, 6, 4, 8, 10, 8, 12, 12, 10, 13, 15, 17] }], format: (v) => money(v * 1000), axisFormat: (v) => "$" + v + "k" });
kit.chart("#c-area", { type: "area", labels: months, series: [{ name: "Active users", data: [210, 260, 250, 320, 380, 360, 420, 470, 450, 520, 560, 610] }] });
kit.chart("#c-bar", { type: "bar", labels: ["Q1", "Q2", "Q3", "Q4"], series: [{ name: "2025", data: [32, 41, 38, 52] }, { name: "2026", data: [38, 47, 45, 61] }] });
kit.chart("#c-stacked", { type: "stacked", labels: ["Mon", "Tue", "Wed", "Thu", "Fri"], series: [{ name: "Done", data: [12, 15, 9, 14, 18] }, { name: "Blocked", data: [3, 2, 4, 1, 2] }, { name: "Failed", data: [1, 2, 1, 3, 1] }] });
kit.chart("#c-hbar", { type: "hbar", labels: ["Go", "Rust", "C#", "TypeScript", "Python"], series: [{ name: "Repos", data: [42, 18, 35, 51, 29] }] });
kit.chart("#c-donut", { type: "donut", series: [{ name: "Done", value: 64 }, { name: "Running", value: 12 }, { name: "Blocked", value: 9 }, { name: "Failed", value: 5 }], center: { value: "90", label: "runs" } });
kit.chart("#c-pie", { type: "pie", series: [{ name: "Desktop", value: 58 }, { name: "Web", value: 31 }, { name: "Mobile", value: 11 }], format: (v) => v + "%" });
const rnd = (n, s) => Array.from({ length: n }, (_, i) => ({ x: +(i * 1.7 + Math.sin(i * s) * 3).toFixed(1), y: +(i * 2.1 + Math.cos(i * s) * 6 + 10).toFixed(1) }));
kit.chart("#c-scatter", { type: "scatter", series: [{ name: "Team A", data: rnd(18, 1.3) }, { name: "Team B", data: rnd(18, 2.1).map((p) => ({ x: p.x + 2, y: p.y * 0.8 })) }], xLabel: "Hours", yLabel: "Tasks" });
$("sections").append(odometerDemo());
$("sections").append(skeletonDemo());
$("sections").append(emptyStateDemo());
$("sections").append(hudDemo());
await import("./data.js"); // appended last, after the sections above
await import("./frame/toc.js"); // the left nav lists every section, so it runs once they are all in

// demoSettings(opts): the kit.settings demo — icons on every section, a "Preferences" caption over the first two, a line above Account, opts.dense for the tight layout
function demoSettings(opts) {
  return kit.settings({
    sections: [
      { id: "general", label: "General", icon: "settings", group: "Preferences", desc: "Basic preferences.", render: () => kit.settingsGroup("General", kit.settingsRow("Enable telemetry", "Share usage data to help improve the app.", el("input", { type: "checkbox", role: "switch", className: "k-switch" })), kit.settingsRow("Marketing emails", "Receive product updates and tips.", el("input", { type: "checkbox", role: "switch", className: "k-switch" }))) },
      { id: "appearance", label: "Appearance", icon: "moon", group: "Preferences", render: () => kit.settingsGroup("Theme", kit.settingsRow("Dark mode", "Follow the kit theme.", btn("sm", "moon", "Toggle", { onclick: () => kit.theme && kit.theme() }))) },
      { id: "account", label: "Account", icon: "user", sep: true, title: "Account", desc: "Manage your plan and credentials.", render: () => kit.settingsGroup("Account", kit.settingsRow("Email", "you@example.com", btn("sm", null, "Sign out"))) },
    ],
    user: { name: "Dao Minh Ngoc", email: "you@example.com", section: "account" },
    ...opts,
  });
}
