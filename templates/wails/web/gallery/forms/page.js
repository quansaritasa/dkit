// Forms demo page: wires the static markup in gallery-forms.html. Tabs switch panels through kit's delegated .k-tabs;
// ?tab= in the URL keeps the open tab (the hash is left alone: the host puts its token there). Each form checks itself with validate.js; nothing is sent.
import * as kit from "/kit/kit.js";
import { validate } from "./validate.js";

const $ = (id) => document.getElementById(id);
document.querySelectorAll("main [data-icon], .k-navbar-end [data-icon]").forEach((s) => s.replaceWith(kit.icon(s.dataset.icon)));

const tabs = $("form-tabs");
const tab = (name) => tabs.querySelector(`[data-value="${name}"]`);
const open = (name) => { const t = tab(name); if (t && t.getAttribute("aria-selected") !== "true") t.click(); };
tabs.addEventListener("change", (e) => {
  const url = new URL(location.href);
  url.searchParams.set("tab", e.detail);
  history.replaceState(null, "", url);
});
document.addEventListener("click", (e) => {
  const link = e.target instanceof Element ? e.target.closest("[data-tab]") : null;
  if (link) { e.preventDefault(); open(link.dataset.tab); }
});
open(new URLSearchParams(location.search).get("tab") || "signin");

const saved = { signin: "Signed in (demo)", register: "Account created (demo)", settings: "Settings saved", horizontal: "Saved (demo)", float: "Saved (demo)" };
for (const name of Object.keys(saved)) {
  const form = $(`${name}-form`);
  validate(form, $(`${name}-status`));
  form.addEventListener("valid", () => kit.toast(saved[name], "success"));
}

// Settings: the section nav marks the group it jumped to.
$("p-settings").querySelector(".k-sidenav").addEventListener("click", (e) => {
  const a = e.target.closest(".k-sidenav-item");
  if (!a) return;
  e.currentTarget.querySelector("[aria-current]")?.removeAttribute("aria-current");
  a.setAttribute("aria-current", "true");
});
$("delete-account").addEventListener("click", async () => {
  if (await kit.confirm("Delete your account? This cannot be undone.", { ok: "Delete", danger: true })) kit.toast("Deleted (demo: nothing changed)", "info");
});
$("theme-toggle").addEventListener("click", () => kit.theme.set(kit.theme.isDark ? "light" : "dark"));

// UI Inspector (Ctrl/Cmd + Shift + , or the Inspect button): hover any element to see its classes and the CSS files that style it.
kit.inspector({
  ignore: ["[data-inspect-toggle]"],
  onToggle: (on) => document.querySelectorAll("[data-inspect-toggle]").forEach((b) => b.setAttribute("aria-pressed", String(!!on))),
});
$("demo-inspect").addEventListener("click", () => window.UIInspector && window.UIInspector.toggle());
