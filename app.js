import * as kit from "./kit/kit.js";

const { el, mods, statusPill, statusClass } = kit;
const $ = (id) => document.getElementById(id);

function render(items) {
  $("list").replaceChildren(...items.map((it) =>
    el("div", { className: mods("k-item", statusClass(it.status)) + " k-enter" }, el("div", { className: "k-row k-between" }, it.text, statusPill(it.status)))));
}

async function load() {
  try { render(await kit.call("items")); } catch (e) { kit.toast(e.message, "danger"); }
}

$("add").onsubmit = async (e) => {
  e.preventDefault();
  const text = $("text").value;
  if (text.trim() && !(await kit.confirm("Add “" + text + "”?", { ok: "Add" }))) return;
  try { render(await kit.call("items/add", { text })); $("text").value = ""; kit.toast("Added", "success"); }
  catch (err) { kit.toast(err.message, "danger"); }
};

$("actions").append(kit.theme.button());
kit.on("items:changed", (n) => console.log("items:", n));
load();
