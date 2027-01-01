// Gallery demo: app shell = .k-navbar on top, a collapsible .k-sidebar at the start and a .k-sidebar-end at the end.
import * as kit from "/kit/kit.js";

const { el, icon, iconBtn } = kit;
const ITEMS = [["home", "Dashboard"], ["chart", "Reports"], ["folder", "Projects"], ["settings", "Settings"]];
const DETAILS = [["info", "Details"], ["clock", "History"], ["user", "People"]];

const item = ([ic, label], i) => el("a", { className: "k-sidenav-item", ariaCurrent: i === 0 ? "page" : null }, icon(ic), el("span", { className: "k-sidenav-label", textContent: label }));
const grip = () => el("div", { className: "k-sidebar-grip", role: "separator", ariaOrientation: "vertical", tabIndex: 0, title: "Drag to resize, double-click to collapse" });

export function shellDemo() {
  const side = el("aside", { className: "k-sidebar", id: "demo-sidebar" },
    el("div", { className: "k-sidebar-head" }, el("strong", { className: "k-sidebar-title", textContent: "Workspace" }),
      iconBtn("flat", "menu", "Collapse sidebar", { id: "demo-sidebar-toggle", attrs: { "data-k-sidebar-toggle": "", "aria-expanded": "true" } })),
    el("nav", { className: "k-sidenav" }, ...ITEMS.map(item)), grip());
  const end = el("aside", { className: "k-sidebar k-sidebar-end", id: "demo-sidebar-end", style: "--k-sidebar-w: 12rem" },
    el("nav", { className: "k-sidenav", ariaLabel: "Inspector" }, ...DETAILS.map(item)), grip());
  const endToggle = iconBtn("flat", "sidebar", "Toggle the end sidebar", { id: "demo-sidebar-end-toggle", attrs: { "data-k-sidebar-toggle": "", "aria-controls": "demo-sidebar-end", "aria-expanded": "true" } });
  const top = el("nav", { className: "k-navbar" }, el("span", { className: "k-navbar-brand", textContent: "App" }), el("span", { className: "k-navbar-end" }, endToggle, kit.avatar({ name: "Ada Lovelace", size: "sm" })));
  const body = el("div", { className: "k-card k-pad k-grow", textContent: "Page content" });
  return el("div", { className: "k-stack", style: "height:16rem" }, top, el("div", { className: "k-shell k-gap-2 k-fill" }, side, body, end));
}
