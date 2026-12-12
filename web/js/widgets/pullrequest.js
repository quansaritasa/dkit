// pullrequest.js — kit.pullrequest(): a dialog that opens a GitHub pull request for a local git repo (any repo, e.g. one from kit.folderpicker).
// Needs kit.BindPullRequest on the Go side ("pr/create"), and the gh CLI logged in on the machine that runs the app.
import { btn, busy, el } from "../base/dom.js";
import { call } from "../base/transport.js";
import { toast } from "../services/toast.js";

// await pullrequest({ repo, title, body, base, head, draft }) -> { url, existing } | null (closed without creating).
// base "" = the repo's default branch, head "" = the branch checked out in repo. The first field is the PR title.
export function pullrequest({ repo, title = "", body = "", base = "", head = "", draft = false, heading = "Open a pull request" } = {}) {
  return new Promise((resolve) => {
    let result = null, pending = false;
    const err = el("div", { className: "k-alert k-alert-danger", hidden: true });
    const field = (label, control) => el("label", { className: "k-stack k-gap-1" }, el("span", { className: "k-label", textContent: label }), control);
    const titleIn = el("input", { className: "k-input", value: title, placeholder: "What changed", ariaLabel: "Title" });
    const bodyIn = el("textarea", { className: "k-textarea", value: body, rows: 5, ariaLabel: "Description" });
    const baseIn = el("input", { className: "k-input", value: base, placeholder: "Default branch", ariaLabel: "Base branch" });
    const draftIn = el("input", { className: "k-check", type: "checkbox", checked: draft, ariaLabel: "Draft" });
    const create = btn("primary", null, "Create");
    const dlg = el("dialog", { className: "k-dialog k-pullrequest" }, el("div", { className: "k-stack k-gap-3 k-pad-lg" },
      el("div", { className: "k-h3", textContent: heading }),
      el("div", { className: "k-faint k-small k-pullrequest-repo", textContent: head ? `${repo} · ${head}` : repo }),
      err, field("Title", titleIn), field("Description", bodyIn), field("Base", baseIn),
      el("label", { className: "k-row k-gap-2" }, draftIn, "Draft"),
      el("div", { className: "k-row k-gap-2 k-end" }, btn("flat", null, "Cancel", { onclick: () => { if (!pending) dlg.close(); } }), create)));
    document.body.append(dlg);

    create.onclick = async () => {
      if (pending) return;
      err.hidden = true;
      if (!titleIn.value.trim()) { titleIn.setAttribute("aria-invalid", "true"); titleIn.focus(); return; }
      titleIn.removeAttribute("aria-invalid");
      pending = true;
      try {
        result = await busy(create, call("pr/create", { repo, title: titleIn.value, body: bodyIn.value, base: baseIn.value.trim(), head, draft: draftIn.checked }));
        toast(result.existing ? "Pull request already open" : "Pull request created", "success");
        dlg.close();
      } catch (e) { err.hidden = false; err.textContent = e.message || String(e); }
      pending = false;
    };
    dlg.addEventListener("cancel", (e) => { if (pending) e.preventDefault(); }); // Esc while the push runs would resolve null though the PR still gets created
    dlg.addEventListener("close", () => { resolve(result); dlg.remove(); });
    dlg.showModal();
    titleIn.focus();
  });
}
