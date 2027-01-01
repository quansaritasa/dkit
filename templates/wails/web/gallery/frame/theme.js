// Gallery demo: a theme <select> listing every theme in --k-themes, kept in step with kit.theme (also moved by the toggle button).
// Demo pages with a static <select id="theme-select"> in their markup get it filled and wired on load.
import * as kit from "/kit/kit.js";

export function bindTheme(sel) {
  sel.replaceChildren(...kit.theme.list.map((t) => kit.el("option", { value: t, textContent: t })));
  const sync = () => { sel.value = kit.theme.get(); };
  sel.onchange = () => kit.theme.set(sel.value);
  document.addEventListener("kit:theme", sync);
  sync();
  return sel;
}

export function themePicker() {
  const sel = bindTheme(kit.el("select", { className: "k-select k-select-sm", id: "theme-select" }));
  return kit.el("label", { className: "g-pick" }, kit.el("span", { className: "k-label", textContent: "Theme" }), sel);
}

const fixed = document.getElementById("theme-select");
if (fixed) bindTheme(fixed);
