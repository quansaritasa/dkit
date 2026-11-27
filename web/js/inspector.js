// inspector.js — binds the optional kit/inspector pack (ui-inspector) to Ctrl/Cmd + \ on load.
// No-op when the pack's script is not on the page. Call inspector({ shortcut: ... }) to rebind.
export function inspector(opts) {
  const ui = window.UIInspector;
  if (!ui) return false;
  ui.init({ shortcut: "Mod+\\", ...opts });
  return true;
}
inspector();
