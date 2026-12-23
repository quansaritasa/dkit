// inspector.js — starts the optional kit/inspector pack (ui-inspector) on load with its default shortcut, Ctrl/Cmd + Shift + , or Ctrl/Cmd + \
// No-op when the pack's script is not on the page. Call inspector({ shortcut: ... }) to rebind.
export function inspector(opts) {
  const ui = typeof window !== "undefined" ? window.UIInspector : null;
  if (!ui) return false;
  ui.init(opts);
  return true;
}
if (typeof window !== "undefined") inspector();
