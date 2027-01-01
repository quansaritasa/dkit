// text.js — every word the core controls show or read out, in one table, so an app can translate or reword them.
// text({ search: "Tìm…", more: "thêm {n}" }) changes some words and returns the whole table. {n}, {name}… are filled in by the control.
// Call it before building controls: what is already on the page keeps its words. An option such as placeholder still wins.
const words = {
  // shared
  ok: "OK", cancel: "Cancel", close: "Close", done: "Done", open: "Open", previous: "Previous", next: "Next", remove: "Remove {name}",
  maximize: "Maximize", restore: "Restore", copied: "Copied", copyFailed: "Copy failed", switchTheme: "Switch theme",
  // choosing
  fontSample: "The quick brown fox jumps over the lazy dog.\nSphinx of black quartz, judge my vow.\nABCDEFGHIJKLMNOPQRSTUVWXYZ\nabcdefghijklmnopqrstuvwxyz\n0123456789 ({[ ]}) &@?! => 0O 1lI",
  search: "Search…", searchName: "Search", noMatch: "No match", select: "Select…", clearAll: "Clear all", more: "+{n} more",
  pages: "Pagination", rating: "Rating", stars: "{n} of {max}", pickDate: "Pick a date…", pickRange: "Pick a range…", today: "Today",
  // shortcuts and palette
  shortcuts: "Keyboard shortcuts", showShortcuts: "Show keyboard shortcuts", general: "General", thenKey: "then",
  command: "Type a command…", openPalette: "Open command palette", recent: "Recent",
  // panels
  typing: "Typing", drawer: "Drawer", resizeDrawer: "Resize drawer", settings: "Settings", searchSettings: "Search settings",
  // data
  resizeColumn: "Resize column", resizePane: "Resize pane", selectRow: "Select row", selectAllRows: "Select all rows",
  table: "Table", series: "Series", value: "Value", total: "Total", chart: "{type} chart", trend: "trend from {from} to {to}", noTrend: "empty trend",
  when: "When", then: "Then", toggleBranches: "Show or hide branches", addBelow: "Add branch below", addBranch: "Add branch", removeBranch: "Remove",
  // files
  fileType: "{name}: file type not allowed", fileSize: "{name}: larger than {mb} MB", fileCount: "At most {n} files", fileCountOne: "At most 1 file",
};

export const t = (key, vars = {}) => words[key].replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? "");

export function text(next = {}) {
  const unknown = Object.keys(next).filter((k) => !Object.hasOwn(words, k));
  if (unknown.length) throw new Error("kit.text has no " + unknown.join(", "));
  for (const [k, v] of Object.entries(next)) words[k] = String(v);
  return { ...words };
}
