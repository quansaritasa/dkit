// Gallery: the Display section (badges, meters, avatars, tabs, tables, chat bubbles). Imported by gallery.js.
import * as kit from "/kit/kit.js";

const { el, btn, iconBtn, icon } = kit;

// Takes gallery.js's helpers so every section keeps the same row and label markup.
export function displaySection({ section, row, html, INTENTS }) {
  const stat = (label, value, delta, up, data, slot) => el("div", { className: "k-card k-stat" },
    el("span", { className: "k-stat-label", textContent: label }), el("span", { className: "k-stat-value", textContent: value }),
    el("div", { className: "k-row k-between" }, el("span", { className: "k-stat-delta " + (up ? "k-stat-delta-up" : "k-stat-delta-down"), textContent: delta }), kit.sparkline(data, { slot, area: true })));
  const users = [
    { name: "Ada Lovelace", role: "Engineer", runs: 42, cost: 12.5, status: "done" },
    { name: "Alan Turing", role: "Research", runs: 17, cost: 4.25, status: "running" },
    { name: "Grace Hopper", role: "Lead", runs: 63, cost: 21.0, status: "blocked" },
    { name: "Linus T.", role: "Kernel", runs: 8, cost: 1.75, status: "failed" },
    // More rows so the table scrolls under its sticky header; runs stay inside 9-62 so the sort test's ends hold.
    ...["Barbara Liskov", "Ken Thompson", "Margaret Hamilton", "Dennis Ritchie", "Frances Allen", "Edsger Dijkstra", "Radia Perlman", "Donald Knuth", "Hedy Lamarr", "John Backus"]
      .map((name, i) => ({ name, role: ["Engineer", "Research", "Lead", "Kernel"][i % 4], runs: 11 + i * 5, cost: 2 + i * 1.5, status: ["done", "running", "done", "blocked", "failed"][i % 5] })),
  ];
  const tbl = kit.table([
    { key: "name", label: "Name", format: (v) => el("span", { className: "k-row" }, kit.avatar({ name: v, size: "sm" }), v) },
    { key: "role", label: "Role" },
    { key: "runs", label: "Runs", num: true },
    { key: "cost", label: "Cost", num: true, format: (v) => "$" + v.toFixed(2) },
    { key: "status", label: "Status", format: (v) => kit.statusPill(v) },
  ], users, { variants: "hover striped sticky", sortable: true });
  tbl.id = "demo-table";
  tbl.style.setProperty("--k-table-h", "22rem"); // taller than the 4 rows it used to show, short enough to scroll

  return section("Display",
    row("Badge|k-badge", ...INTENTS.map((i) => el("span", { className: "k-badge k-badge-" + i, textContent: i === "primary" ? "12" : i })), el("span", { className: "k-badge k-badge-soft k-badge-success", textContent: "soft" }), el("span", { className: "k-badge k-badge-outline k-badge-danger", textContent: "outline" })),
    row("Chip / tag|k-chip", el("span", { className: "k-chip", textContent: "design" }), el("span", { className: "k-chip" }, "removable", el("button", { className: "k-chip-remove", textContent: "×", ariaLabel: "Remove" }))),
    row("Usage meter|k-meter", ...[["5h", "6%", "2h", 6, "success"], ["7d", "48%", "3d", 48, "info"], ["Opus", "82%", "5h", 82, "warn"], ["5h", "97%", "20m", 97, "danger"]].map(([h, p, t, n, i]) => el("span", { className: `k-meter k-meter-${i}`, style: `--k-pct:${n}%` }, el("span", { className: "k-meter-h", textContent: h }), el("span", { className: "k-meter-v" }, el("b", { textContent: p }), "·", el("small", { textContent: `resets ${t}` }))))),
    row("Meter thresholds|kit.meter · data-k-warn / data-k-danger", ...[20, 75, 95].map((n) => meterDemo(n, { warn: 70, danger: 90 })), ...[10, 45, 80].map((n) => meterDemo(n, { low: 30, high: 60, optimum: 0 }))),
    row("Clickable meter|k-meter (button)", el("button", { type: "button", className: "k-meter k-meter-warn", style: "--k-pct:82%", onclick: () => kit.toast("Opus usage: 82%") }, el("span", { className: "k-meter-h", textContent: "Opus" }), el("span", { className: "k-meter-v" }, el("b", { textContent: "82%" }), "·", el("small", { textContent: "resets 5h" })))),
    row("Status pill|kit.statusPill · k-status", ...["done", "running", "blocked", "failed", "new", "queued"].map(kit.statusPill)),
    row("Status dot|k-dot", el("span", { className: "k-dot" }), ...INTENTS.slice(0, 5).map((i) => el("span", { className: "k-dot k-dot-" + i })), el("span", { className: "k-dot k-dot-live" }), el("span", { className: "k-muted k-small", textContent: "k-dot-live" })),
    row("Avatar / group / presence|kit.avatar · k-avatar", kit.avatar({ name: "Ada Lovelace", presence: "online" }), kit.avatar({ name: "Alan Turing", presence: "away", size: "lg" }), kit.avatar({ name: "Grace Hopper", presence: "busy", size: "xl", square: true }),
      el("span", { className: "k-avatar-group" }, ...["Ada L", "Bob K", "Cy D", "+5"].map((n) => kit.avatar({ name: n })))),
    row("Notification badge|k-indicator", el("span", { className: "k-indicator" }, el("span", { className: "k-indicator-item k-badge k-badge-danger k-badge-sm", textContent: "3" }), iconBtn("", "bell", "Notifications"))),
    row("Keyboard key|k-kbd", el("span", { className: "k-kbd", textContent: "Ctrl" }), "+", el("span", { className: "k-kbd", textContent: "K" })),
    row("Tooltip|[data-tip]", btn("", null, "Top", { attrs: { "data-tip": "Tooltip on top" } }), btn("", null, "Bottom", { attrs: { "data-tip": "Below", "data-tip-pos": "bottom" } }), btn("", null, "Right", { attrs: { "data-tip": "Right side", "data-tip-pos": "right" } })),
    el("span", { className: "k-label", textContent: "Stat card + sparkline (k-stat, kit.sparkline)" }),
    el("div", { className: "k-grid k-cols-3", style: "margin:10px 0" }, stat("Revenue", "$48.2k", "12.4%", true, [3, 4, 3.5, 5, 6, 5.5, 7, 8], 0), stat("Errors", "126", "4.1%", false, [9, 7, 8, 6, 7, 5, 4, 5], 1), stat("Active users", "2,941", "8.0%", true, [20, 22, 21, 25, 27, 30, 29, 33], 2)),
    row("Progress bar|k-progress", el("progress", { className: "k-progress", value: 35, max: 100, style: "width:200px" }), el("progress", { className: "k-progress k-progress-success", value: 80, max: 100, style: "width:200px" }), el("progress", { className: "k-progress k-progress-warn k-progress-sm", style: "width:200px" })),
    row("Radial progress|k-radial", ...[[25, "primary"], [60, "success"], [90, "danger"]].map(([v, i]) => el("div", { className: "k-radial k-radial-" + i, style: "--k-value:" + v, textContent: v + "%", role: "progressbar", ariaValueNow: String(v) }))),
    row("Spinner / dots / skeleton|k-spinner k-dots k-skeleton", el("span", { className: "k-spinner k-spinner-sm" }), el("span", { className: "k-spinner" }), el("span", { className: "k-spinner k-spinner-lg k-spinner-success" }), html('<span class="k-dots"><i></i><i></i><i></i></span>'), el("div", { className: "k-skeleton", style: "width:160px;height:14px" })),
    row("Tabs|k-tabs", html('<div class="k-tabs" role="tablist"><button class="k-tab" role="tab" aria-selected="true">Overview</button><button class="k-tab" role="tab" aria-selected="false">Activity</button><button class="k-tab" role="tab" aria-selected="false">Settings</button></div>')),
    row("Pill tabs|k-tabs-pills", html('<div class="k-tabs k-tabs-pills" role="tablist"><button class="k-tab" role="tab" aria-selected="true">All</button><button class="k-tab" role="tab" aria-selected="false">Open</button><button class="k-tab" role="tab" aria-selected="false">Closed</button></div>')),
    row("Boxed tabs|k-tabs-boxed", html('<div class="k-tabs k-tabs-boxed" role="tablist"><button class="k-tab" role="tab" aria-selected="true">List</button><button class="k-tab" role="tab" aria-selected="false">Board</button></div>')),
    row("Card tabs|k-tabs-cards", html('<div class="k-tabs k-tabs-cards" role="tablist"><button class="k-tab" role="tab" aria-selected="false">CHANGELOG.md</button><button class="k-tab" role="tab" aria-selected="true">README.md</button><button class="k-tab" role="tab" aria-selected="false">LICENSE</button></div>')),
    row("Folder tabs|k-tabs-folder", html('<div class="k-tabs k-tabs-folder" role="tablist"><button class="k-tab" role="tab" aria-selected="false">CHANGELOG.md</button><button class="k-tab" role="tab" aria-selected="true">README.md</button><button class="k-tab" role="tab" aria-selected="false">LICENSE</button></div>')),
    row("Soft tabs|k-tabs-soft", html('<div class="k-tabs k-tabs-soft" role="tablist"><button class="k-tab" role="tab" aria-selected="false">All</button><button class="k-tab" role="tab" aria-selected="true">Local</button><button class="k-tab" role="tab" aria-selected="false">Recent</button></div>')),
    row("Highlight: top edge|k-tabs-edge", html('<div class="k-tabs k-tabs-cards k-tabs-edge" role="tablist"><button class="k-tab" role="tab" aria-selected="false">CHANGELOG.md</button><button class="k-tab" role="tab" aria-selected="true">README.md</button><button class="k-tab" role="tab" aria-selected="false">LICENSE</button></div>')),
    row("Highlight: left edge|k-tabs-edge-left", html('<div class="k-tabs k-tabs-soft k-tabs-edge-left" role="tablist"><button class="k-tab" role="tab" aria-selected="false">All</button><button class="k-tab" role="tab" aria-selected="true">Local</button><button class="k-tab" role="tab" aria-selected="false">Recent</button></div>')),
    row("Highlight: ring|k-tabs-ring", html('<div class="k-tabs k-tabs-pills k-tabs-ring" role="tablist"><button class="k-tab" role="tab" aria-selected="false">All</button><button class="k-tab" role="tab" aria-selected="true">Local</button><button class="k-tab" role="tab" aria-selected="false">Recent</button></div>')),
    row("Steps|k-steps", html('<ol class="k-steps"><li class="k-step k-step-done">spec</li><li class="k-step k-step-current">build</li><li class="k-step">review</li><li class="k-step">done</li></ol>'), html('<ol class="k-steps"><li class="k-step k-step-done">spec</li><li class="k-step k-step-error">build</li><li class="k-step">review</li></ol>')),
    row("Task list|k-tasks", html('<ul class="k-tasks" style="flex:1"><li class="k-task k-task-done">Fix worktree resume and empty task ID</li><li class="k-task k-task-done">Improve gate tail and failure reasons</li><li class="k-task k-task-active">Add tests and verify suites</li><li class="k-task">Rebuild engine binary</li></ul>')),
    row("Pagination|kit.pagination", kit.pagination({ pages: 12, page: 5, onChange: (p) => kit.toast("Page " + p) })),
    row("Alert banner|k-alert-<intent>", el("div", { className: "k-stack", style: "flex:1" }, ...["info", "success", "warn", "danger"].map((i) => el("div", { className: "k-alert k-alert-" + i }, icon(i === "success" ? "check" : i === "info" ? "info" : "warn"), "This is a " + i + " alert.")))),
    el("div", { className: "k-grid k-cols-2", style: "margin-top:10px" },
      el("div", { className: "k-stack" }, el("span", { className: "k-label", textContent: "Table (kit.table: sortable, striped, hover, sticky)" }), tbl),
      el("div", { className: "k-stack" },
        el("span", { className: "k-label", textContent: "Accordion (k-accordion)" }),
        html('<details class="k-accordion" open><summary>What is the kit?</summary><div>Go routes + themed web controls for web and desktop apps.</div></details><details class="k-accordion"><summary>Does it need Node?</summary><div>No. Plain files embedded in the Go binary.</div></details>'),
        el("span", { className: "k-label", textContent: "Accordion group (data-mode=single, data-collapsible=false)" }),
        html('<div class="k-accordion-group" data-mode="single" data-collapsible="false"><details class="k-accordion" open><summary>One</summary><div>Opening another closes this.</div></details><details class="k-accordion"><summary>Two</summary><div>Closing this opens the next one.</div></details></div>'),
        el("span", { className: "k-label", textContent: "Timeline (k-timeline)" }),
        html('<ol class="k-timeline"><li class="k-timeline-item k-timeline-item-success"><div class="k-timeline-time">09:12</div>Spec written</li><li class="k-timeline-item"><div class="k-timeline-time">09:20</div>Build started</li><li class="k-timeline-item k-timeline-item-danger"><div class="k-timeline-time">09:31</div>Gate failed</li></ol>'),
      ),
    ),
    el("div", { className: "k-grid k-cols-2", style: "margin-top:10px" },
      el("div", { className: "k-stack" }, el("span", { className: "k-label", textContent: "List (k-list, k-list-hover)" }), html('<ul class="k-list k-list-hover"><li class="k-list-item"><span class="k-dot k-dot-success"></span>API gateway<span class="k-end k-muted k-small">healthy</span></li><li class="k-list-item"><span class="k-dot k-dot-warn"></span>Worker pool<span class="k-end k-muted k-small">degraded</span></li><li class="k-list-item"><span class="k-dot k-dot-danger"></span>Database<span class="k-end k-muted k-small">down</span></li></ul>')),
      el("div", { className: "k-stack" }, el("span", { className: "k-label", textContent: "Chat bubble / divider / list item (k-bubble, k-divider, k-item)" }),
        el("div", { className: "k-bubble", textContent: "Can you ship the build tonight?" }), el("div", { className: "k-bubble k-bubble-me", textContent: "Yes — after the review passes." }),
        el("div", { className: "k-divider", textContent: "today" }),
        el("button", { className: "k-item k-item-warn", attrs: { "aria-current": "true" } }, el("div", { className: "k-strong", textContent: "Selected item (k-item-warn)" }), el("div", { className: "k-small k-muted", textContent: "aria-current=true" }))),
    ),
    row("Chat bubble tip|kit.bubble", ...[
      { text: "bottom", tip: "bottom" }, { text: "top · center", tip: "top", at: "center" }, { text: "left · 30%", tip: "left", at: "30%" },
      { text: "right · end", tip: "right", end: true, me: true }, { text: "end · 2rem", tip: "bottom", at: "2rem", end: true, me: true },
    ].map((o) => el("div", { style: "flex:1;padding:var(--k-s-2)" }, kit.bubble(o)))),  // flex:1 gives each cell a real width for the bubble's 70% cap
    bubbleThread(row),
  );
}

// Chat panel: each message slides in, the other side types first, Replay restarts it. The tip points at the avatar's center (1.75rem avatar -> .875rem from the bottom).
function bubbleThread(row) {
  const box = el("div", { className: "k-stack k-gap-3", style: "min-height:15rem", attrs: { "aria-live": "polite" } });
  const lines = [
    { at: 0, name: "Ada Lovelace", text: "Can you ship the build tonight?" },
    { at: 700, name: "Alan Turing", me: true, text: "Checking the gate…", typing: 1200 },
    { at: 2400, name: "Alan Turing", me: true, text: "Gate is green. Shipping now.", typing: 1200 },
    { at: 4200, name: "Ada Lovelace", text: "Great, thank you!", typing: 900 },
  ];
  const say = ({ name, me, text, typing }) => box.append(el("div", { className: "k-row k-gap-2", style: "align-items:flex-end" + (me ? ";flex-direction:row-reverse" : "") },
    kit.avatar({ name, size: "sm" }), kit.bubble({ text, me, typing, tip: me ? "right" : "left", end: true, at: ".875rem" })));
  let timers = [];
  const play = () => { timers.forEach(clearTimeout); box.replaceChildren(); timers = lines.map((l) => setTimeout(() => say(l), l.at)); };
  play();
  return row("Chat bubble typing|kit.bubble", el("div", { className: "k-card k-stack k-gap-3", style: "flex:1;padding:var(--k-s-3) var(--k-s-4)" },
    el("div", { className: "k-row k-between" }, el("span", { className: "k-small k-muted", textContent: "Typing dots, then the text grows in from its tip" }), btn("sm", null, "Replay", { onclick: play })), box));
}


// A k-meter whose fill is chosen by kit.meter from thresholds, not by a hard-coded intent class.
function meterDemo(value, th) {
  const m = el("span", { className: "k-meter" }, el("span", { className: "k-meter-h", textContent: Object.keys(th).join("/") }), el("span", { className: "k-meter-v" }, el("b", { textContent: value + "%" })));
  kit.meter(m, { value, ...th });
  return m;
}
