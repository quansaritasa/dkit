// Gallery demo: kit.filter inline and inside a popover.
import * as kit from "/kit/kit.js";

const { el, btn } = kit;
const groups = [
  { id: "status", label: "Status", icon: "tag", collapse: 4, options: [
    { label: "Backlog", value: "backlog", color: "#8892a6" }, { label: "Internal", value: "internal", color: "#d4a017" },
    { label: "Ready", value: "ready", color: "#f0703c" }, { label: "In Dev", value: "dev", color: "#2f9bef" },
    { label: "Code Review", value: "review", color: "#9b7be0" }, { label: "In QA", value: "qa", color: "#d65bd0" }, { label: "Done", value: "done", color: "#3cae6b" } ] },
  { id: "priority", label: "Priority", icon: "star", options: ["Highest", "High", "Medium", "Low"] },
  { id: "age", label: "Created age", icon: "clock", options: ["Today", "< 3d", "Less than a week", "Less than a month", "A month or more"] },
];

export function filterDemo() {
  const inline = kit.filter({ groups, value: { status: ["dev"] }, className: "k-card"});
  inline.id = "demo-filter";
  const open = btn("sm soft primary", "search", "Filter in popover", { id: "demo-filter-btn" });
  open.onclick = () => {
    const f = kit.filter({ groups, onDone: () => close() });
    const close = kit.popover(open, f);
  };
  return el("div", { className: "k-stack k-gap-3" }, inline, el("div", {}, open));
}
