// reply.js — kit.reply: draws an agent reply parsed into typed blocks (Go side: go/reply Parse). Data in, k-reply markup out.
// Self-contained pack: see README.md. Every dkit dependency comes through deps.js.
import { el, markdown, copyBtn } from "./deps.js";
import { chart, colour } from "./chart.js";

export { chart as replyChart }; // one chart block alone, for a page that draws the other blocks itself

const TONE = { done: "success", partial: "warn", blocked: "danger" };

const head = (b) => el("div", { className: "k-reply-head" },
  el("div", { className: "k-row k-gap-1 k-reply-chips" },
    ...[b.model, b.repo, b.skill, b.task].filter(Boolean).map((s) => el("span", { className: "k-chip", textContent: s }))),
  b.text ? el("span", { className: "k-reply-summary", textContent: b.text }) : null);

const table = (b) => el("div", { className: "k-table-wrap" },
  el("table", { className: "k-table k-table-compact" },
    el("thead", {}, el("tr", {}, ...(b.cols || []).map((c) => el("th", { textContent: c })))),
    el("tbody", {}, ...(b.rows || []).map((r) => el("tr", {}, ...r.map((c) => el("td", { textContent: c })))))));

const code = (b) => el("div", { className: "k-reply-code" },
  el("pre", { className: "k-log", textContent: b.text || "" }),
  copyBtn("Copy", b.text || "", { className: "k-btn-xs k-btn-flat k-reply-copy" }));

// A plan's steps: done ticked, the step in progress highlighted unless a later reply made the plan stale.
const plan = (b) => el("ul", { className: "k-tasks k-reply-plan", ariaLabel: "Plan" },
  ...(b.steps || []).map((s) => el("li", { className: "k-task" + (s.status === "done" ? " k-task-done" : s.status === "doing" && !b.stale ? " k-task-active" : ""), textContent: s.text })));

// The option's letter as a filled key, in the colour of the same option's chart dot. The host owns the real hotkeys.
const optionKey = (i) => {
  const k = el("kbd", { className: "k-kbd k-reply-key", textContent: String.fromCharCode(65 + i) });
  k.style.setProperty("--c", colour(i));
  return k;
};

// A choice is shown, not answered: opts.onChoice(value) makes the options buttons; without it they are a static list.
const choice = (b, onChoice) => el("div", { className: "k-reply-choice" },
  b.text ? el("div", { className: "k-reply-question", textContent: b.text }) : null,
  el("div", { className: "k-row k-gap-1 k-reply-options" }, ...(b.options || []).map((o, i) => {
    const kids = [optionKey(i), el("span", { textContent: o.label + (o.pick ? " ★" : "") })];
    return onChoice ? el("button", { type: "button", className: "k-btn k-btn-sm k-reply-option", onclick: () => onChoice(o.value || o.label) }, ...kids)
      : el("span", { className: "k-chip k-reply-option" }, ...kids);
  })));

const end = (b) => el("span", { className: `k-badge k-badge-soft k-badge-${TONE[b.status] || "success"} k-reply-end`, textContent: b.status || "done" });

function one(key, b, opts) {
  switch (b.t) {
    case "header": return head(b);
    case "table": return table(b);
    case "code": return code(b);
    case "plan": return plan(b);
    case "choice": return choice(b, opts.onChoice);
    case "chart": return chart(b, opts.onChoice); // a point with a value is clickable like a choice option
    case "end": return end(b);
    default: return markdown(key, b.text, { className: "md-view k-reply-md" });
  }
}

// reply(blocks, { key, onChoice }) -> .k-reply. key keeps markdown nodes cached across re-renders of the same reply.
export function reply(blocks, opts = {}) {
  const key = opts.key || "reply";
  return el("div", { className: "k-reply" }, ...(blocks || []).map((b, i) => one(`${key}:${i}`, b, opts)));
}
