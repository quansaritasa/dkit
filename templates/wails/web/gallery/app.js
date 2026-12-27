// Gallery demo page: a full-page app on the flush shell. Layout is in gallery-app.html; this fills icons, filters and the table.
import * as kit from "/kit/kit.js";

const { el, btn, iconBtn, icon } = kit;
const $ = (id) => document.getElementById(id);
const PEOPLE = [["Grace Hopper", "ghopper"], ["Alan Turing", "aturing"], ["Katherine Johnson", "kjohnson"]];
const STATES = [["all", "All visits"], ["Due", "Due"], ["Ready", "Ready for sign-off"], ["Overdue", "Overdue"]];
const LOOK = { Ready: "success", Overdue: "danger", Due: "warn" };

// Made-up rows; every fifth one is older than 6 months.
const ROWS = Array.from({ length: 60 }, (_, i) => {
  const [name, login] = PEOPLE[i % 3], status = ["Ready", "Overdue", "Ready", "Due"][i % 4], old = i % 5 === 4;
  return {
    id: "V26-" + String(1001 + i), date: new Date(2026, old ? 1 : 8 + (i % 3), 1 + (i % 27)), site: "S-" + (200 + (i % 7) * 15), area: "Area " + (1 + (i % 4)),
    name, login, status, scan: status !== "Overdue", signed: status === "Ready" ? "Signed" : "\u2014", tries: `${i % 3} of 5`, old,
  };
});

const two = (main, sub) => el("span", {}, main, el("small", { textContent: sub }));
const MORE = [{ label: "Open visit", value: "Open", icon: "external" }, { label: "Copy number", value: "Copy", icon: "copy" }, { sep: true }, { label: "Remove", value: "Remove", icon: "trash", danger: true }];
const actions = (_, r) => {
  const more = iconBtn("flat sm", "more", "More for " + r.id);
  kit.dropdown(more, MORE, (v) => kit.toast(`${v}: ${r.id}`), { align: "end" }); // last column: hang the menu inward from the button
  return el("div", { className: "k-row a-actions" }, btn("sm", null, "Upload", { onclick: () => kit.toast("Upload for " + r.id) }), more);
};
const COLUMNS = [
  { key: "id", label: "Visit", format: (v) => el("strong", { textContent: v }) },
  { key: "date", label: "Date", format: (v) => v.toLocaleDateString("en", { month: "short", day: "numeric", year: "numeric" }) },
  { key: "site", label: "Site", format: (v, r) => two(v, r.area) },
  { key: "name", label: "Technician", format: (v, r) => two(v, r.login) },
  { key: "status", label: "Status", format: (v) => el("span", { className: "k-badge k-badge-" + LOOK[v], textContent: v }) },
  { key: "scan", label: "Scan", format: (v) => (v ? el("a", { className: "k-link", href: "#", textContent: "View" }) : el("span", { className: "k-muted", textContent: "No scan" })) },
  { key: "signed", label: "Signed" },
  { key: "tries", label: "Resubmits" },
  { key: "act", label: "", format: actions },
];

let state = "all";
function draw() {
  const pool = ROWS.filter((r) => (!$("recent").checked || !r.old) && (!$("tech").value || r.login === $("tech").value));
  $("status").replaceChildren(...STATES.map(([v, label]) => {
    const n = v === "all" ? pool.length : pool.filter((r) => r.status === v).length;
    return el("button", { type: "button", className: "k-seg-item", attrs: { "data-value": v, "aria-pressed": String(v === state) } }, label + " ", el("span", { className: "k-faint k-num", textContent: n }));
  }));
  const rows = pool.filter((r) => state === "all" || r.status === state);
  if (!rows.length) return $("visits").replaceChildren(el("div", { className: "k-empty", textContent: "No visits match" }));
  const table = kit.table(COLUMNS, rows, { variants: "hover sticky", sortable: true });
  table.querySelectorAll("tbody tr").forEach((tr, i) => { tr.children[1].dataset.sortValue = rows[i].date.getTime(); });
  const last = table.querySelector("th:last-child"); // the action column has no name and no sort
  last.removeAttribute("aria-sort");
  last.removeAttribute("tabindex");
  last.append(el("span", { className: "k-sr-only", textContent: "Actions" }));
  $("visits").replaceChildren(table);
}

document.querySelectorAll("[data-icon]").forEach((s) => s.replaceWith(icon(s.dataset.icon)));
$("account-avatar").replaceWith(kit.avatar({ name: "Ada Lovelace" }));
$("tech").append(el("option", { value: "", textContent: "All technicians" }), ...PEOPLE.map(([name, login]) => el("option", { value: login, textContent: name })));
$("status").addEventListener("change", (e) => { state = e.detail; draw(); });
$("tech").addEventListener("change", draw);
$("recent").addEventListener("change", draw);
$("refresh").onclick = () => kit.busy($("refresh"), new Promise((r) => setTimeout(r, 600))).then(() => kit.toast("Up to date", "success"));
kit.dropdown($("account"), [{ label: "Switch theme", value: "theme", icon: "moon" }, { label: "Back to the gallery", value: "gallery", icon: "logout" }],
  (v) => (v === "theme" ? kit.theme.set(kit.theme.isDark ? "light" : "dark") : location.assign("gallery.html")));
document.addEventListener("click", (e) => { // demo links go nowhere; a nav row becomes the open page
  const a = e.target.closest('a[href="#"]');
  if (!a) return;
  e.preventDefault();
  if (!a.matches(".k-sidenav-item")) return;
  document.querySelector('.k-sidenav-item[aria-current="page"]')?.removeAttribute("aria-current");
  a.setAttribute("aria-current", "page");
});
if (matchMedia("(max-width: 56.25em)").matches) kit.sidebar($("app-nav"), true); // small screen: start as the icon rail
draw();

// UI Inspector (Ctrl/Cmd + Shift + , or the Inspect button): hover any element to see its classes and the CSS files that style it.
kit.inspector({
  ignore: ["[data-inspect-toggle]"],
  onToggle: (on) => document.querySelectorAll("[data-inspect-toggle]").forEach((b) => b.setAttribute("aria-pressed", String(!!on))),
});
$("demo-inspect").addEventListener("click", () => window.UIInspector && window.UIInspector.toggle());
