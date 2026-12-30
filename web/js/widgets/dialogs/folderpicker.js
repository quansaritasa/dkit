// folderpicker.js — kit.folderpicker(): choose a git repo from a scan list, or browse folders. Needs kit.BindFolderPicker on the Go side.
import { btn, closeOutside, el } from "../../base/dom.js";
import { call, transportName } from "../../base/transport.js";
import { tree } from "../tree/index.js";
import { winHead } from "../../base/winhead.js";
import { chrome as paint } from "../../base/chrome.js";

const DRIVES = "::drives"; // virtual folder above the Windows drive roots
const join = (dir, name) => dir === DRIVES ? name : dir.replace(/[\\/]$/, "") + (dir.includes("\\") && !dir.includes("/") ? "\\" : "/") + name;
const label = (name, git) => (name === DRIVES ? "This PC" : name) + (git ? " · git" : "");

// await folderpicker({ title, exclude: [paths], git: true, chrome }) -> path, or null when cancelled. chrome styles the head and button strip, as on kit.dialog.
// git: true (default) only accepts a git repo; false accepts any folder.
let fpSeq = 0;
export function folderpicker({ title = "Add a repo", exclude = [], git = true, chrome = {} } = {}) {
  return new Promise((resolve) => {
    const prev = document.activeElement;
    let browsing = "", browseMode = false, picked = "", found = [], seq = 0;
    const isGit = new Map();
    const err = el("div", { className: "k-alert k-alert-danger", hidden: true });
    const status = el("span", { className: "k-faint k-small" });
    const list = el("div", { className: "k-list k-folderpicker-list" });
    const filter = el("input", { className: "k-input k-input-sm", placeholder: "Filter repos", ariaLabel: "Filter repos" });
    const pathIn = el("input", { className: "k-input k-input-sm k-folderpicker-path", placeholder: "Type a path", ariaLabel: "Path" });
    const treeBox = el("div", { className: "k-folderpicker-tree k-scroll" });
    const drives = el("div", { className: "k-row k-gap-1", hidden: true });
    const ok = btn("primary", null, "Add", { disabled: true });
    const up = btn("sm", "up", "Up");
    const rescan = btn("sm flat", "refresh", "Rescan");
    const mode = btn("sm flat", null, "Browse folders");
    const native = btn("sm", "folder", "Choose…", { hidden: true });
    const reposView = el("div", { className: "k-stack k-gap-2" }, el("div", { className: "k-row k-gap-2" }, filter, rescan), list, status);
    const browseView = el("div", { className: "k-stack k-gap-2", hidden: true },
      el("div", { className: "k-row k-gap-2" }, up, pathIn, btn("sm", null, "Go", { onclick: () => browse(pathIn.value) }), native), drives, treeBox);
    const tid = "k-fp-t-" + ++fpSeq;
    const h = chrome.head === false ? null : winHead(title, { movable: false, onClose: () => dlg.close() });
    if (h) { h.title.id = tid; h.title.after(mode); }
    const foot = el("div", { className: "k-dialog-foot" }, btn("flat", null, "Cancel", { onclick: () => dlg.close() }), ok);
    paint(h && h.head, foot, chrome);
    const dlg = el("dialog", { className: "k-dialog k-folderpicker", attrs: h ? { "aria-labelledby": tid } : { "aria-label": title } }, ...(h ? [h.head] : []),
      el("div", { className: "k-dialog-body k-stack k-gap-3" }, ...(h ? [] : [mode]), err, reposView, browseView), foot);
    document.body.append(dlg);

    const live = () => dlg.open;
    const fail = (e) => { err.hidden = !e; err.textContent = e ? e.message || String(e) : ""; };
    const selection = () => (browseMode ? (!git || isGit.get(browsing) ? browsing : "") : picked);
    const sync = () => { ok.disabled = !selection(); ok.title = selection() ? "" : browseMode ? "not a git repo" : "pick a repo"; };
    const finish = (path) => { resolve(path); dlg.close(); };
    ok.onclick = () => selection() && finish(selection());

    function pick(path) {
      picked = path;
      for (const b of list.children) b.setAttribute("aria-current", String(b.title === path));
      sync();
    }
    function renderList() {
      const q = filter.value.trim().toLowerCase();
      const shown = found.filter((r) => r.path.toLowerCase().includes(q));
      list.replaceChildren(...shown.map((r) => {
        const b = el("button", { type: "button", className: "k-item", title: r.path },
          el("strong", { textContent: r.name }), el("span", { className: "k-faint k-small k-folderpicker-where", textContent: r.path }));
        b.onclick = () => pick(r.path);
        b.ondblclick = () => finish(r.path);
        return b;
      }));
      pick(shown.some((r) => r.path === picked) ? picked : "");
    }
    async function scan() {
      const mine = ++seq;
      fail(null);
      found = []; renderList(); rescan.disabled = true; status.textContent = "Searching for repos…";
      try {
        const j = await call("folderpicker/scan", { exclude });
        if (mine !== seq || !live()) return;
        found = j.repos; renderList();
        const n = found.length;
        status.textContent = (n ? `${n} repo${n === 1 ? "" : "s"} found` : "No new repos found") + (j.partial ? " · search hit its time limit" : " · missing one? Browse folders");
      } catch (e) { if (mine === seq && live()) { status.textContent = ""; fail(e); } }
      finally { if (mine === seq) rescan.disabled = false; }
    }
    const nodes = (dir, dirs) => dirs.map((d) => { const id = join(dir, d.name); isGit.set(id, d.git); return { id, label: label(d.name, d.git), lazy: true }; });
    async function browse(path) {
      const mine = ++seq;
      try {
        const j = await call("folderpicker/ls", { path: path || "" });
        if (mine !== seq || !browseMode || !live()) return;
        isGit.set(j.path, j.git);
        drives.hidden = !j.drives.length;
        drives.replaceChildren(...j.drives.map((r) => btn("sm", null, r, { onclick: () => browse(r) })));
        up.disabled = !j.parent; up.onclick = () => browse(j.parent);
        const t = tree([{ id: j.path, label: label(j.path, j.git), children: nodes(j.path, j.dirs) }], {
          toggleOnClick: false, expanded: [j.path], selected: j.path,
          load: async (n) => { const r = await call("folderpicker/ls", { path: n.id }); return mine === seq && live() ? nodes(n.id, r.dirs) : []; },
          onSelect: (n) => { browsing = n.id; pathIn.value = n.id === DRIVES ? "" : n.id; sync(); },
          onError: (e) => mine === seq && live() && fail(e),
        });
        t.addEventListener("dblclick", (e) => { if (e.target.closest?.('[role="treeitem"]') && !e.target.closest(".k-caret") && selection()) finish(selection()); });
        treeBox.firstChild?.destroy?.();
        treeBox.replaceChildren(t);
        browsing = j.path; pathIn.value = j.path === DRIVES ? "" : j.path; sync(); fail(null);
      } catch (e) { if (mine === seq && live()) fail(e); }
    }
    mode.onclick = () => {
      browseMode = !browseMode; seq++; fail(null);
      reposView.hidden = browseMode; browseView.hidden = !browseMode; mode.textContent = browseMode ? "Repo list" : "Browse folders";
      browseMode ? browse(browsing) : scan(); sync();
    };
    native.onclick = async () => {
      native.disabled = true;
      try { const j = await call("folderpicker/pick", { path: browsing, title }); if (j.path && live()) await browse(j.path); } catch (e) { fail(e); } finally { native.disabled = false; }
    };
    pathIn.onkeydown = (e) => { if (e.key === "Enter") { e.preventDefault(); browse(pathIn.value); } };
    pathIn.oninput = () => { ok.disabled = true; ok.title = "press Go to open the typed path"; };
    filter.oninput = renderList;
    // Enter takes the only match, so typing a name then Enter adds it without reaching for the mouse.
    filter.onkeydown = (e) => { if (e.key === "Enter" && list.children.length === 1) { e.preventDefault(); finish(list.children[0].title); } };
    rescan.onclick = scan;
    dlg.addEventListener("close", () => {
      seq++;
      treeBox.firstChild?.destroy?.();
      resolve(null);
      dlg.remove();
      if (prev && prev.isConnected && prev.focus) prev.focus({ preventScroll: true });
    });
    transportName().then((n) => { native.hidden = n !== "wails"; }).catch(() => {});
    closeOutside(dlg, () => dlg.close());
    dlg.showModal();
    filter.focus();
    scan();
  });
}
