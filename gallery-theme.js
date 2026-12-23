// Gallery demo: a labelled <select> listing every theme in --k-themes, kept in step with kit.theme (also moved by the toggle button).
import * as kit from "./kit/kit.js";

export function themePicker() {
  const sel = kit.el("select", { className: "k-select k-select-sm", id: "theme-select" },
    ...kit.theme.list.map((t) => kit.el("option", { value: t, textContent: t })));
  const sync = () => { sel.value = kit.theme.get(); };
  sel.onchange = () => kit.theme.set(sel.value);
  document.addEventListener("kit:theme", sync);
  sync();
  return kit.el("label", { className: "g-pick" }, kit.el("span", { className: "k-label", textContent: "Theme" }), sel);
}
