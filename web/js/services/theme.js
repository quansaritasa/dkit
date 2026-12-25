// theme.js — theme list, get/set/next, switch button; applies the saved or system theme on load, or follows the app's (data-k-theme).
import { btn, icon } from "../base/dom.js";
import { t } from "../base/text.js";

const THEME_KEY = "kit-theme";

function themeList() {
  const raw = getComputedStyle(document.documentElement).getPropertyValue("--k-themes").replace(/["']/g, "").trim();
  const list = raw.split(/\s+/).filter(Boolean);
  return list.length ? list : ["light", "dark"];
}

const themeBtns = new Set();
let themeListening = false;
function paintThemeBtn(b) { b.replaceChildren(icon(theme.isDark ? "sun" : "moon")); }
function onThemeChange() {
  for (const ref of themeBtns) {
    const b = ref.deref();
    if (!b) themeBtns.delete(ref);
    else paintThemeBtn(b);
  }
}
export const theme = {
  get list() { return themeList(); },
  get: () => document.documentElement.dataset.theme || "light",
  // Reads the theme's CSS color-scheme, so tokens.css stays the one source of truth.
  get isDark() { return getComputedStyle(document.documentElement).colorScheme === "dark"; },
  set(name) {
    if (!themeList().includes(name)) return;
    applyTheme(name);
    try { localStorage.setItem(THEME_KEY, name); } catch { /* storage may be unavailable */ }
    document.dispatchEvent(new CustomEvent("kit:theme", { detail: { name, dark: theme.isDark } }));
  },
  next() { const list = themeList(); theme.set(list[(list.indexOf(theme.get()) + 1) % list.length]); },
  button(props) {
    const b = btn("square flat", null, null, { ariaLabel: t("switchTheme"), title: t("switchTheme"), ...props });
    paintThemeBtn(b);
    b.onclick = theme.next;
    themeBtns.add(new WeakRef(b));
    if (!themeListening) { themeListening = true; document.addEventListener("kit:theme", onThemeChange); }
    return b;
  },
};
(function initTheme() {
  if (typeof document === "undefined") return;
  if (document.documentElement.dataset.kTheme === "app") return followApp();
  let saved = null;
  try { saved = localStorage.getItem(THEME_KEY); } catch { /* ignore */ }
  const sys = typeof window !== "undefined" && window.matchMedia && matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  applyTheme(themeList().includes(saved) ? saved : sys);
})();
// <html data-k-theme="app">: the app has its own light/dark switch and saves it. The kit follows html.dark and never picks a mode.
function followApp() {
  const root = document.documentElement;
  const sync = () => {
    const dark = root.classList.contains("dark");
    if (!root.dataset.theme || theme.isDark !== dark) root.dataset.theme = dark ? "dark" : "light";
  };
  sync();
  new MutationObserver(sync).observe(root, { attributes: true, attributeFilter: ["class"] });
}
// html.dark follows color-scheme (so midnight/charcoal count); vendored widgets (md-editor) key on it.
function applyTheme(name) {
  document.documentElement.dataset.theme = name;
  document.documentElement.classList.toggle("dark", theme.isDark);
}
