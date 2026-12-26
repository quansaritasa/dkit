// Gallery: big-data and hierarchy controls (kit.vtable, kit.tree). Imported by gallery.js.
import * as kit from "/kit/kit.js";
import ColorPicker from "/kit/color/color-picker.js";

const { el } = kit;
const section = (title, ...kids) => el("section", { className: "k-card g-sec k-enter" }, el("h2", { className: "k-h2", textContent: title }), ...kids);
const label = (text) => el("span", { className: "k-label", textContent: text });

// ---------- vtable: 100k rows ----------
const N = 100000;
const states = ["done", "running", "blocked", "failed", "new", "queued"];
const rows = Array.from({ length: N }, (_, i) => ({ id: i + 1, name: "Item " + (i + 1), owner: ["Ada", "Alan", "Grace", "Linus"][i % 4], state: states[i % 6], size: (i * 7919) % 10000, path: "/srv/data/" + ["a", "b", "c"][i % 3] + "/item-" + (i + 1) + ".dat", note: "Double-click a Name or Size to edit" }));
const status = el("span", { className: "k-muted k-small", textContent: "0 selected" });
const vt = kit.vtable([
  { key: "id", label: "ID", num: true, width: 5 },
  { key: "name", label: "Name", width: 14, editable: true },
  { key: "owner", label: "Owner", width: 10 },
  { key: "state", label: "State", width: 10, format: (v) => kit.statusPill(v) },
  { key: "size", label: "Size", num: true, width: 9, editable: true, format: (v) => kit.fmtNum(v) },
  { key: "path", label: "Path", width: "1fr" },
  { key: "note", label: "Note", width: 30 },
], rows, { sortable: true, select: "multi", pin: 2, rowKey: (r) => r.id, onSelect: (r) => status.textContent = r.length + " selected" });
vt.id = "demo-vtable";
const jump = kit.btn("sm", "down", "Jump to row 99,999", { onclick: () => vt.scrollToIndex(N - 1) });

// ---------- vtable: nested rows + pinned total ----------
const team = (dept, names) => names.map((n, i) => ({ id: dept + "/" + n, name: n, kind: "Team", cost: 1200 * (i + 2) + dept.length * 300 }));
const depts = [["Engineering", ["Platform", "Apps", "Data"]], ["Design", ["Brand", "Product"]], ["Sales", ["EMEA", "APAC", "Americas"]]]
  .map(([d, teams]) => { const kids = team(d, teams); return { id: d, name: d, kind: "Department", cost: kids.reduce((a, k) => a + k.cost, 0), kids }; });
const budget = kit.vtable([
  { key: "name", label: "Name", width: "1fr" },
  { key: "kind", label: "Kind", width: 10 },
  { key: "cost", label: "Cost / month", num: true, width: 10, format: (v) => kit.fmtNum(v) },
], depts, { sortable: true, rowKey: (r) => r.id, children: (r) => r.kids, expanded: ["Engineering"], pinBottom: [{ name: "Total", kind: "", cost: depts.reduce((a, d) => a + d.cost, 0) }] });
budget.id = "demo-vtable-nested";
budget.style.setProperty("--k-vtable-h", "16rem");

// ---------- tree: nav menu + lazy folder view ----------
const nav = kit.tree([
  { id: "home", label: "Home", icon: "home" },
  { id: "reports", label: "Reports", icon: "chart", children: [
    { id: "daily", label: "Daily", icon: "calendar" },
    { id: "monthly", label: "Monthly", icon: "calendar" },
  ] },
  { id: "settings", label: "Settings", icon: "settings", children: [
    { id: "profile", label: "Profile", icon: "user" },
    { id: "alerts", label: "Notifications", icon: "bell" },
  ] },
], { selected: "home", expanded: ["reports"], onSelect: (n) => { if (!n.children) kit.toast("Go to " + n.label); } });
nav.id = "demo-tree-nav";

const dirs = { src: ["components", "lib", "main.go"], components: ["Button.js", "Table.js"], lib: ["util.js"] };
const node = (name) => (name in dirs ? { id: name, label: name, lazy: true } : { id: name, label: name });
const files = kit.tree([node("src"), { id: "README.md", label: "README.md" }], {
  toggleOnClick: false,
  load: (n) => new Promise((ok) => setTimeout(() => ok(dirs[n.id].map(node)), 400)), // stands in for a backend call
  onSelect: (n) => kit.toast("Selected " + n.label),
});
files.id = "demo-tree-files";

document.getElementById("sections").append(
  section("Data (kit.vtable, kit.tree)",
    el("div", { className: "k-stack" }, el("div", { className: "k-row k-gap-3" }, label("Virtual table (kit.vtable): 100,000 rows. Sort, multi-select, drag column edges, pinned columns, Enter/double-click to edit"), jump, status), vt),
    el("div", { className: "k-stack", style: "margin-top:1rem" }, label("Nested rows (children) and a pinned total (pinBottom): click a chevron, or → / ← on the Name column"), budget),
    el("div", { className: "k-grid k-cols-2", style: "margin-top:1rem" },
      el("div", { className: "k-stack" }, label("Tree menu (kit.tree) (arrow keys, click toggles branches)"), nav),
      el("div", { className: "k-stack" }, label("Folder tree (kit.tree), lazy children (caret / double-click / → to open)"), files))));

// ---------- Optional packs: md-editor + ui-inspector + color-picker ----------
const sampleMd = [
  "## Markdown viewer / editor (`md-editor`, `kit.markdown`)",
  "",
  "Rendered live via `kit.markdown(key, text)` with the vendored **md-editor** pack — switches seamlessly between light and dark themes.",
  "",
  "- [x] Headings, lists, tables, and blockquotes",
  "- [x] Code blocks with one-click copy & Beautify",
  "- [ ] Mount only when needed (`app.Mount = map[string]fs.FS{\"md\": md.Files}`)",
  "",
  "| Host | Transport | Runtime |",
  "| --- | --- | --- |",
  "| Go / Wails | `kitwails.Bridge` | Native webview |",
  "| Electron | `window.dkit` IPC | Chromium |",
  "| Tauri 2 | `dkit_call` command | WebView |",
  "",
  "```js",
  "import * as kit from \"/kit/kit.js\";",
  "const items = await kit.call(\"items/add\", { text: \"Ship 0.2.1\" });",
  "kit.toast(`Saved ${items.length} items`, \"success\");",
  "```",
].join("\n");

const mdHost = el("div", { className: "k-doc", id: "demo-markdown" }, kit.markdown("gallery-md", sampleMd));
const inspCard = el("div", { className: "k-card k-card-flat k-pad-lg k-stack k-gap-3" },
  el("div", { className: "k-row k-between k-wrap" },
    el("div", { className: "k-stack k-gap-1" },
      el("div", { className: "k-h3", textContent: "UI Inspector (`ui-inspector`, `kit.inspector`)" }),
      el("span", { className: "k-small k-muted", textContent: "Hover any control, click to pin, edit CSS vars live, press M for Match last, or copy a prompt for an AI agent." })),
    el("div", { className: "k-row k-gap-2" },
      el("span", { className: "k-kbd", textContent: "Ctrl / ⌘" }), "+", el("span", { className: "k-kbd", textContent: "\\" }),
      kit.btn("primary sm", "search", "Toggle Inspector", { attrs: { "data-inspect-toggle": "", "aria-pressed": "false" }, onclick: () => window.UIInspector && window.UIInspector.toggle() }))));

const colorHost = el("div", { id: "demo-color-host" });
const colorSample = el("p", { id: "demo-color-sample", className: "k-doc", textContent: "This sentence takes the picked color." });
new ColorPicker({ triggers: colorHost, initialColors: { color: "#0f766e" }, onChange: (c) => { colorSample.style.color = c.color; } });
colorSample.style.color = "#0f766e";
const colorCard = el("div", { className: "k-card k-card-flat k-pad-lg k-stack k-gap-3" },
  el("div", { className: "k-h3", textContent: "Color picker (`color-picker`)" }),
  el("span", { className: "k-small k-muted", textContent: "Click the square: 360 text and 360 background presets, HEX / RGB / HSL, opacity. Mount with app.Mount {\"color\": color.Files}." }),
  colorHost, colorSample);

document.getElementById("sections").append(
  section("Optional Packs (kit.markdown · kit.inspector · color picker)",
    el("div", { className: "k-stack k-gap-4" }, inspCard, colorCard, mdHost)));
