// Gallery: big-data and hierarchy controls (kit.vtable, kit.tree). Imported by gallery.js.
import * as kit from "/kit/kit.js";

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
    el("div", { className: "k-stack" }, el("div", { className: "k-row k-gap-3" }, label("kit.vtable: 100,000 rows. Sort, multi-select, drag column edges, pinned columns, Enter/double-click to edit"), jump, status), vt),
    el("div", { className: "k-grid k-cols-2", style: "margin-top:16px" },
      el("div", { className: "k-stack" }, label("kit.tree: navigation menu (arrow keys, click toggles branches)"), nav),
      el("div", { className: "k-stack" }, label("kit.tree: folder view, lazy children (caret / double-click / → to open)"), files))));
