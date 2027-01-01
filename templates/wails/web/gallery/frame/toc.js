// Gallery left nav: one k-sidenav-item per section, so a click jumps straight to it. The aside is in gallery.html;
// this fills it once gallery.js has appended every section, and marks the section in view with aria-current.
import * as kit from "/kit/kit.js";

const { el, icon } = kit;
// First word of a section title -> its icon on the collapsed rail.
const ICON = { Buttons: "plus", Effects: "star", Inputs: "edit", Display: "chart", Filter: "filter", App: "sidebar", Overlays: "maximize",
  AI: "user", More: "more", Charts: "chart", HUD: "sliders", Data: "database", Optional: "folder" };
const slug = (s) => "sec-" + s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

document.querySelectorAll("#toc-toggle [data-icon]").forEach((s) => s.replaceWith(icon(s.dataset.icon)));
const nav = document.getElementById("toc");
const items = new Map(); // section -> its nav item
document.querySelectorAll("#sections > section").forEach((sec) => {
  const title = sec.querySelector("h2")?.textContent.trim();
  if (!title) return;
  const label = title.replace(/\s*\(.*\)$/, "").replace(/:.*$/, "");
  sec.id ||= slug(label);
  const a = el("a", { className: "k-sidenav-item", href: "#" + sec.id }, icon(ICON[label.split(/\s/)[0]] || "chevronRight"), el("span", { className: "k-sidenav-label", textContent: label }));
  items.set(sec, a);
  nav.append(a);
});

// The topmost section whose heading has crossed under the sticky navbar is the current one.
const mark = () => {
  const line = (document.querySelector(".g-nav")?.getBoundingClientRect().bottom || 0) + 24;
  let cur = null;
  for (const sec of items.keys()) if (sec.getBoundingClientRect().top <= line) cur = sec;
  cur ||= items.keys().next().value;
  items.forEach((a, sec) => (sec === cur ? a.setAttribute("aria-current", "page") : a.removeAttribute("aria-current")));
};
addEventListener("scroll", mark, { passive: true });
mark();
