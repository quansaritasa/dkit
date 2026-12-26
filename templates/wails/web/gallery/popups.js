// Gallery demos: palette, shortcuts help, folder picker, phone QR, movable dialog, dropzone, decision tree.
import * as kit from "/kit/kit.js";

const { el, btn } = kit;

// Stands in for the Go routes of the folder picker and the phone QR, so the starter app binds neither.
const FOLDERS = { "/demo": ["projects", "notes"], "/demo/projects": ["dkit", "website"], "/demo/notes": [] };
const REPOS = ["/demo/projects/dkit", "/demo/projects/website"];
const nameOf = (path) => path.slice(path.lastIndexOf("/") + 1);
let token = 1;
const remote = () => ({ url: "http://192.0.2.1:8765/#token=demo-" + token, note: "Demo address: nothing listens there.", canRotate: true });
const ROUTES = {
  "folderpicker/scan": ({ exclude = [] } = {}) => ({ repos: REPOS.filter((p) => !exclude.includes(p)).map((path) => ({ name: nameOf(path), path })), partial: false }),
  "folderpicker/ls": ({ path } = {}) => {
    const at = path || "/demo";
    if (!FOLDERS[at] && !REPOS.includes(at)) throw new Error("no such folder: " + at);
    return { path: at, parent: at === "/demo" ? "" : at.slice(0, at.lastIndexOf("/")), git: REPOS.includes(at), drives: [], dirs: (FOLDERS[at] || []).map((name) => ({ name, git: REPOS.includes(at + "/" + name) })) };
  },
  "remote/info": remote,
  "remote/rotate": () => { token++; return remote(); },
};
kit.setTransport({ name: "gallery", call: async (method, args) => ROUTES[method](args || {}) });

const COMMANDS = [["new", "New file", "File", "file"], ["open", "Open folder", "File", "folder"], ["search", "Search everywhere", "Go", "search"], ["prefs", "Open settings", "Go", "settings"]]
  .map(([id, label, group, icon]) => ({ id, label, group, icon, run: () => kit.toast("Command: " + label) }));

export function popupDemos(row) {
  return [
    row("Movable dialog popup|kit.dialog movable", btn("", null, "Movable dialog", { id: "demo-movable", onclick: () => kit.dialog({ title: "Drag me by the title", body: "Drag the title, size it from the corner, or use the maximize button.", resizable: true }) })),
    row("Command palette popup|kit.palette", btn("", "search", "Command palette", { id: "demo-palette", onclick: () => kit.palette({ items: COMMANDS }) })),
    row("Keyboard shortcuts popup|kit.shortcuts.help", btn("", null, "Shortcuts (or press ?)", { id: "demo-shortcuts", onclick: () => kit.shortcuts.help() })),
    row("Folder picker popup|kit.folderpicker", btn("", "folder", "Pick a folder", { id: "demo-folderpicker", onclick: async () => { const path = await kit.folderpicker(); if (path) kit.toast("Picked " + path, "success"); } })),
    row("Phone QR popup|kit.remoteconnect", btn("", "link", "Open on your phone", { id: "demo-remote", onclick: () => kit.remoteconnect() })),
  ];
}

export function composerDemos(row) {
  const box = el("div", { className: "k-card k-pad k-stack k-gap-2 k-grow", id: "demo-dropzone" });
  const attach = btn("sm", "plus", "Attach", { onclick: () => files.open() });
  box.append(el("textarea", { className: "k-textarea", placeholder: "Drop or paste an image, PDF or text file here…", ariaLabel: "Message" }), el("div", {}, attach));
  const files = kit.dropzone(box, { accept: "image/*,.pdf,.txt", max: 4, maxBytes: 5e6 });
  const tree = kit.decisiontree([{ label: "Build fails", text: "Open the log", children: [{ label: "A test is flaky", text: "Fix the root cause" }] }]);
  tree.id = "demo-dtree";
  tree.classList.add("k-grow");
  return [row("File drop area|kit.dropzone", box), row("If-this-then-that tree|kit.decisiontree", tree)];
}
