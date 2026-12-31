// Layout recipes page: the layouts are static markup in gallery-recipes.html. This wires only the Copy buttons and the theme toggle (theme.js fills the theme select).
import * as kit from "/kit/kit.js";

document.querySelectorAll("[data-icon]").forEach((s) => s.replaceWith(kit.icon(s.dataset.icon)));
document.querySelectorAll("[data-recipe]").forEach((r) => {
  const src = r.querySelector("[data-src]");
  const old = r.querySelector("[data-copy]");
  old.replaceWith(kit.copyBtn("Copy", () => src.innerHTML.trim(), { className: "k-btn k-btn-sm" }));
});
document.getElementById("theme-toggle").addEventListener("click", () => kit.theme.set(kit.theme.isDark ? "light" : "dark"));
