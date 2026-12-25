import * as kit from "../../web/kit.js";
import { backend } from "./backend.js";

const { el } = kit, $ = (id) => document.getElementById(id);
kit.setTransport(backend); // a real host brings its own transport: delete this line

const STATUS = { "In Development": "info", Backlog: "neutral", Done: "success" };
const dash = (v) => (v == null ? "–" : String(v));
const pill = (s) => el("span", { className: "k-status k-status-" + STATUS[s], textContent: s });
const short = (name) => name.replace(/ (\w)\w*$/, " $1");
let board, current = "31";

// ---------- Left: the task ----------
const field = (label, control) => el("label", { className: "k-field" }, el("span", { className: "k-field-label", textContent: label }), control);
function choose(label, key, options, task) {
  const box = el("select", { className: "k-select k-select-sm" }, ...options.map((o) => el("option", { textContent: o, selected: o === task[key] })));
  box.onchange = () => update({ [key]: box.value });
  return field(label, box);
}
const fact = (label, value) => el("div", { className: "k-stat" }, el("span", { className: "k-stat-label", textContent: label }), el("span", { className: "k-stat-value", textContent: value }));
const photo = () => el("div", { className: "photo", textContent: "Photo in the original" });

function comment(c) {
  return el("article", { className: "comment" }, kit.avatar({ name: c.by, size: "sm" }),
    el("div", { className: "k-stack" },
      el("div", { className: "k-row" }, el("b", { textContent: c.by }), el("span", { className: "k-muted", textContent: c.when }), c.edited ? el("em", { className: "k-muted", textContent: "edited" }) : null),
      el("div", { className: "k-card k-card-flat k-pad k-stack" }, el("span", { textContent: c.text }), c.photo ? photo() : null)));
}

function drawTask(t) {
  $("tab-title").textContent = t.title;
  const people = kit.combobox({ options: ["Grace Hopper", "Ada Lovelace", "Alan Turing"], value: t.assignee, label: "Assignee", placeholder: "Nobody", onChange: (assignee) => update({ assignee }) });
  const status = kit.dropdown(kit.btn("info soft round sm", null, t.status || "Draft"), Object.keys(STATUS).map((s) => ({ label: s, value: s, checked: s === t.status })), (s) => update({ status: s }));
  const add = ["Child", "Related", "Task"].map((x) => kit.btn("flat primary sm", "plus", x));
  $("task").replaceChildren(
    el("div", { className: "k-stack k-gap-3" },
      el("div", { className: "k-row k-wrap" },
        el("nav", { ariaLabel: "Breadcrumb" }, el("ol", { className: "k-breadcrumbs" }, el("li", {}, el("a", { href: "#", textContent: t.epic })), el("li", { ariaCurrent: "page", textContent: t.key }))),
        status, el("span", { className: "k-row k-gap-0 k-end" }, ...add)),
      el("section", { className: "k-card" },
        el("header", { className: "k-card-head" }, el("h1", { className: "k-card-title", textContent: t.title }), kit.iconBtn("flat sm", "more", "Task actions", { className: "k-btn k-btn-flat k-btn-sm k-btn-square k-end" })),
        el("div", { className: "k-card-body k-stack k-gap-3" }, el("p", { textContent: t.about }), photo())),
      el("section", { className: "k-card k-pad props three" }, el("div", { className: "k-field" }, el("span", { className: "k-field-label", textContent: "Assignee" }), people),
        field("Reporter", el("span", { className: "k-row value" }, kit.avatar({ name: t.reporter, size: "sm" }), t.reporter)), choose("Release", "release", ["Unreleased", "1.0", "1.1"], t)),
      el("section", { className: "k-card k-pad props three" }, choose("Components", "component", ["Web Client", "Server"], t), choose("Priority", "priority", ["High", "Medium", "Low"], t), choose("Sprint", "sprint", board.groups.map((g) => g.name), t)),
      el("section", { className: "k-card facts" }, fact("Estimate", dash(t.hours)), fact("Spent", dash(t.spent)), fact("Left", "–"), fact("Ratio", t.pct == null ? "–" : t.pct + "%")),
      el("section", { className: "k-card k-pad props three" }, field("Created", el("span", { className: "value", textContent: t.created })), field("Updated", el("span", { className: "value", textContent: t.updated })), field("Labels", el("span", { className: "value k-muted", textContent: "None" }))),
      el("details", { className: "k-accordion" }, el("summary", { textContent: "Details" }), el("div", { className: "k-muted", textContent: "Files, worklog, child and linked issues" }))),
    el("details", { className: "k-accordion comments", open: true }, el("summary", { textContent: `Comments (${t.comments.length})` }),
      el("div", { className: "k-stack k-gap-4" }, ...(t.comments.length ? t.comments.map(comment) : [el("div", { className: "k-empty", textContent: "No comments yet" })]))));
}
const update = async (change) => { drawTask(await kit.call("task/update", { id: current, ...change })); await drawBoard(); };
async function open(id) {
  current = id;
  drawTask(await kit.call("task/get", { id }));
  for (const tr of document.querySelectorAll("tr[data-id]")) tr.setAttribute("aria-selected", String(tr.dataset.id === id));
}

// ---------- Right: the board ----------
const td = (className, ...kids) => el("td", { className }, ...kids);
const push = (id) => el("button", { type: "button", className: "k-btn k-btn-flat k-btn-primary k-btn-xs", attrs: { "data-push": id } }, kit.icon("upload"), "Push");
const over = (pct) => (pct == null ? "–" : pct > 100 ? el("span", { className: "k-badge k-badge-soft k-badge-danger k-badge-sm", textContent: pct + "%" }) : pct + "%");

function row(t) {
  const name = el("button", { type: "button", className: "k-btn k-btn-link", textContent: t.title });
  name.onclick = () => open(t.id);
  return el("tr", { ariaSelected: String(t.id === current), attrs: { "data-id": t.id } },
    td("", el("input", { type: "checkbox", className: "k-check k-check-sm", ariaLabel: "Select " + t.title })),
    td("", el("span", { className: "k-badge k-badge-outline k-badge-sm k-badge-" + (t.draft ? "warn" : "primary"), textContent: t.id })),
    td("", el("div", { className: "k-row" }, name, t.draft ? el("span", { className: "k-row k-end k-none" }, el("span", { className: "k-badge k-badge-outline k-badge-success k-badge-sm", textContent: "Draft" }), push(t.id)) : null)),
    td("k-num", dash(t.hours)), td("k-muted", t.priority), td("", t.assignee ? el("span", { className: "k-chip", textContent: short(t.assignee) }) : "–"), td("", t.status ? pill(t.status) : "–"), td("k-num", dash(t.spent)), td("k-num", over(t.pct)));
}
function group(g, tasks, forced) {
  const isOpen = forced || !g.closed, caret = kit.caret(isOpen);
  const fold = el("button", { type: "button", className: "k-fold", ariaExpanded: String(isOpen) }, caret, el("b", { textContent: g.name }), g.count ? el("em", { textContent: g.count + (g.count > 1 ? " tasks" : " task") }) : null);
  const rows = tasks.map(row);
  const show = (on) => { fold.ariaExpanded = String(on); caret.classList.toggle("k-caret-closed", !on); rows.forEach((r) => { r.hidden = !on; }); };
  fold.onclick = () => { g.closed = fold.ariaExpanded === "true"; show(!g.closed); };
  show(isOpen);
  const head = el("div", { className: "k-row k-gap-3" }, fold,
    g.late ? el("span", { className: "late", textContent: "▲ " + g.late, title: "Problems" }) : null, g.dates ? el("span", { textContent: g.dates }) : null,
    g.done != null ? el("progress", { className: "k-progress k-progress-sm k-progress-warn", value: g.done, max: 100, ariaLabel: "Done" }) : null, g.done != null ? el("span", { className: "k-muted", textContent: g.done + "%" }) : null, g.push ? push(g.id) : null);
  return [
    el("tbody", { className: "gap", ariaHidden: "true" }, el("tr", {}, el("td", { colSpan: 9 }))),
    el("tbody", {}, el("tr", { className: "group" }, el("td", { colSpan: 3 }, head), td("k-num", dash(g.hours)), el("td", { colSpan: 3 }), td("k-num", g.spent == null ? "" : String(g.spent)), td("k-num", g.pct == null ? "" : over(g.pct))), ...rows)];
}

const sorts = { "Board order": null, Title: (a, b) => a.title.localeCompare(b.title), "Most hours": (a, b) => (b.hours || 0) - (a.hours || 0) };
let sort = "Board order", only = [];
function drawRows() {
  const q = $("search").value.trim().toLowerCase(), narrowed = q || only.length;
  const table = document.querySelector(".k-table");
  table.querySelectorAll("tbody").forEach((b) => b.remove());
  for (const g of board.groups) {
    let tasks = g.tasks.filter((t) => (!q || (t.id + " " + t.title).toLowerCase().includes(q)) && (!only.length || only.includes(t.status || "Draft")));
    if (sorts[sort]) tasks = [...tasks].sort(sorts[sort]);
    if (!narrowed || tasks.length) table.append(...group(g, tasks, narrowed));
  }
}
async function drawBoard() {
  const closed = new Map(board?.groups.map((g) => [g.id, g.closed]));
  board = await kit.call("board/load");
  for (const g of board.groups) if (closed.has(g.id)) g.closed = closed.get(g.id);
  drawRows();
  const { hours, spent, lines } = board.totals;
  $("total").replaceChildren(el("div", { className: "k-card-body k-row k-gap-4" }, el("b", { textContent: "Total" }),
    el("div", { className: "k-stack k-gap-1 k-grow" }, ...lines.map(([name, text]) => el("span", {}, el("span", { className: "k-strong", textContent: name + " " }), text))),
    el("span", { textContent: hours + "h planned, " + spent + "h spent" })));
}
function drawNotices() {
  for (const n of board.notices) {
    const x = el("button", { type: "button", className: "k-chip-remove", textContent: "×", ariaLabel: "Dismiss " + n.text });
    const chip = el("span", { className: "k-chip", attrs: { "data-tone": n.tone || "act" } }, n.text, n.action ? el("button", { type: "button", className: "k-btn k-btn-link k-btn-xs", textContent: n.action }) : null, x);
    x.onclick = () => chip.remove();
    $("now").append(chip);
  }
}

// ---------- Shell ----------
document.querySelectorAll("[data-icon]").forEach((n) => n.replaceWith(kit.icon(n.dataset.icon)));
$("me").append(kit.avatar({ name: "Grace Hopper", size: "sm", presence: "online" }));
$("theme").append(kit.theme.button());
document.addEventListener("click", async (e) => {
  const b = e.target.closest("[data-push]");
  if (!b) return;
  b.setAttribute("aria-busy", "true");
  const { pushed } = await kit.call("sprint/push", { id: b.dataset.push });
  b.removeAttribute("aria-busy");
  kit.toast(`Demo: ${pushed} would go to Jira`, "success");
});
$("search").oninput = drawRows;
$("reload").onclick = () => drawBoard();
kit.dropdown($("sort"), () => Object.keys(sorts).map((s) => ({ label: s, value: s, checked: s === sort })), (s) => { sort = s; drawRows(); });
const filter = kit.filter({ groups: [{ id: "status", label: "Status", options: ["In Development", "Backlog", "Draft"] }], onChange: (v) => { only = v.status || []; drawRows(); } });
$("filter").onclick = () => kit.popover($("filter"), filter, { label: "Filters" });
kit.dropdown($("projects"), ["Demo Project", "Records Flow", "RMA Support"].map((label) => ({ label, value: label })));
const skins = { sprint: "Sprint (original look)", "": "Classic", soft: "Soft", dense: "Dense", ink: "Ink", wire: "Wire", geo: "Geo" };
kit.dropdown($("skin"), () => Object.entries(skins).map(([value, label]) => ({ label, value, checked: value === (document.documentElement.dataset.skin || "") })),
  (s) => { if (s) document.documentElement.dataset.skin = s; else delete document.documentElement.dataset.skin; });

await drawBoard();
drawNotices();
await open(current);
document.body.dataset.ready = "";
