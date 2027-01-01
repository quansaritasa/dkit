// Demo page switcher: the brand row (#page-switch) opens a menu of the demo pages; the current one is checked.
// Add a page here and it shows in the switcher on every page that loads this module.
import * as kit from "/kit/kit.js";

export const PAGES = [
  { label: "Gallery: every control", value: "gallery.html", icon: "home" },
  { label: "Forms: sign in, register, settings, layouts", value: "gallery-forms.html", icon: "edit" },
  { label: "Layout recipes: copy and paste", value: "gallery-recipes.html", icon: "sidebar" },
  { label: "App demo: full-page app", value: "gallery-app.html", icon: "sidebar" },
];

export function pageSwitcher(button = document.getElementById("page-switch")) {
  if (!button) return;
  button.querySelectorAll("[data-icon]").forEach((s) => s.replaceWith(kit.icon(s.dataset.icon)));
  const here = location.pathname.split("/").pop() || "gallery.html";
  kit.dropdown(button, () => PAGES.map((p) => ({ ...p, checked: p.value === here })), (v) => { if (v !== here) location.assign(v); },
    { title: "Demo pages" });
}

pageSwitcher();
