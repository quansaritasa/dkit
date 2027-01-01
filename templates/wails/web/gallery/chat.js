// Gallery: AI chat panels (kit.chatbox, kit.reply, chat in a drawer) and the smaller controls the other sections skip.
import { tilesDemo } from "./widgets/tiles.js";
import * as kit from "/kit/kit.js";

const { el, btn, iconBtn, icon } = kit;
const section = (title, ...kids) => el("section", { className: "k-card g-sec k-enter" }, el("h2", { className: "k-h2", textContent: title }), ...kids);
const label = (text) => el("span", { className: "k-label", textContent: text });
const html = (s) => { const t = document.createElement("template"); t.innerHTML = s.trim(); return t.content; };

// A scripted stand-in for kit.BindChat: two modes, a tool line, an approval in Agent mode, then a streamed markdown reply.
// One backend per box, so two boxes on the page never share a thread.
function fakeChat() {
  const prompts = { ask: "Answer questions about this project.", agent: "Change files when the user asks. Ask before shell commands." };
  const modes = () => [{ id: "ask", label: "Ask", prompt: prompts.ask, default: prompts.ask }, { id: "agent", label: "Agent", prompt: prompts.agent, default: prompts.agent }];
  const history = { ask: [{ role: "user", text: "What is dkit?" }, { role: "bot", text: "A **Go + web** kit: themed controls, windows and an AI chat box, embedded in one binary." }], agent: [] };
  let emit = () => {}, timers = [], pending = null, n = 0;
  const later = (ms, fn) => timers.push(setTimeout(fn, ms));
  const halt = () => { timers.forEach(clearTimeout); timers = []; pending = null; };
  const stream = (thread, text) => {
    const words = text.split(/(?<= )/);
    words.forEach((w, i) => later(40 * i, () => emit({ kind: "delta", thread, text: w })));
    later(40 * words.length + 60, () => emit({ kind: "done", thread }));
  };
  const ANSWER = "Here is what I found:\n\n- `kit.chatbox` owns the log, composer and mode buttons\n- `kit.reply` draws typed reply blocks\n\n```js\nkit.chatbox(node, { backend });\n```\n\nAsk me to change something and switch to **Agent** to see an approval.";
  return {
    modes: async () => modes(),
    open: async (mode) => ({ thread: "gallery:" + mode, busy: false, rows: history[mode] || [] }),
    send: async (mode, _args, text) => {
      const thread = "gallery:" + mode, id = "t" + ++n;
      later(300, () => emit({ kind: "tool", thread, id, name: "Read", text: "web/js/widgets/chatbox/index.js" }));
      later(700, () => emit({ kind: "tool_end", thread, id }));
      if (mode !== "agent") return later(900, () => stream(thread, ANSWER));
      later(900, () => emit({ kind: "approval", thread, request: "r" + n, name: "Bash", text: "go test ./... && python -m unittest discover tests  # \"" + text.slice(0, 40) + "\"" }));
      pending = thread;
    },
    stop: async (thread) => { halt(); emit({ kind: "done", thread, stopped: true }); },
    approve: async (thread, _request, allow) => {
      if (pending !== thread) return;
      pending = null;
      if (!allow) return later(200, () => stream(thread, "OK, I did not run it. Tell me what to do instead."));
      const id = "t" + ++n;
      later(200, () => emit({ kind: "tool", thread, id, name: "Bash", text: "go test ./..." }));
      later(1400, () => emit({ kind: "tool_end", thread, id, failed: true }));
      later(1600, () => stream(thread, "One test failed in `web/web_test.go`. The log says the embed list is missing `reply/`. Want me to fix it?"));
    },
    reset: async (mode) => { halt(); history[mode] = []; },
    setPrompt: async (mode, text) => { prompts[mode] = text || modes().find((m) => m.id === mode).default; return modes(); },
    subscribe: (fn) => { emit = fn; return () => { emit = () => {}; halt(); }; },
  };
}

const REPLY = [
  { t: "header", model: "claude", repo: "dkit", skill: "manual", text: "Adding the missing chat demos to the gallery" },
  { t: "plan", steps: [{ text: "Find controls the gallery skips", status: "done" }, { text: "Add chat panels", status: "doing" }, { text: "Run tests", status: "todo" }] },
  { t: "md", text: "The gallery had no **chat box** and no **reply** demo. Both now run on a scripted backend, so no Go route is needed." },
  { t: "table", cols: ["Control", "API"], rows: [["Chat box", "kit.chatbox"], ["Agent reply", "kit.reply"], ["Toolbar", "k-toolbar"]] },
  { t: "code", lang: "js", text: "kit.reply(blocks, { onChoice: (v) => send(v) });" },
  { t: "choice", text: "Commit now?", options: [{ label: "Yes", value: "commit", pick: true }, { label: "Not yet", value: "wait" }] },
  { t: "end", status: "partial" },
];

function chatDemo() {
  const host = el("div", { id: "demo-chatbox" });
  const box = el("div", { className: "k-card k-pad", style: "height:30rem" }, host);
  kit.chatbox(host, { backend: fakeChat(), empty: "Ask a question to start. Try both modes.", onLink: (href) => kit.toast("Link: " + href) });
  const reply = el("div", { className: "k-card k-pad", id: "demo-reply" }, kit.reply(REPLY, { key: "gallery-reply", onChoice: (v) => kit.toast("Choice: " + v) }));
  const openDrawer = () => {
    const node = el("div");
    kit.drawer({ title: "Assistant", side: "right", width: "28rem", resize: true, body: node });
    kit.chatbox(node, { backend: fakeChat() });
  };
  const composerBar = html(`<div class="k-toolbar" role="toolbar" aria-label="Composer tools">
    <button class="k-btn k-btn-sm k-btn-flat" data-tip="Attach">${icon("plus").outerHTML}Attach</button>
    <button class="k-btn k-btn-sm k-btn-flat">${icon("file").outerHTML}Context</button>
    <span class="k-toolbar-sep"></span>
    <select class="k-select k-select-sm" style="width:auto" aria-label="Model"><option>Opus</option><option>Sonnet</option><option>Haiku</option></select>
    <label class="k-choice k-small"><input type="checkbox" role="switch" class="k-switch k-switch-sm" checked> Auto-approve reads</label>
    <span class="k-toolbar-end k-meter k-meter-info" style="--k-pct:48%"><span class="k-meter-h">ctx</span><span class="k-meter-v"><b>48%</b></span></span>
    <button class="k-btn k-btn-sm k-btn-primary">Send</button>
  </div>`);
  return section("AI chat panels (kit.chatbox · kit.reply)",
    el("p", { className: "k-muted k-small", textContent: "Scripted backend in the shape of kit.chatBackend: streaming markdown, tool lines (a failed one turns red), an approval card in Agent mode, Stop, New chat and the system prompt editor (gear)." }),
    el("div", { className: "k-grid k-cols-2" },
      el("div", { className: "k-stack" }, label("Chat box (kit.chatbox)"), box),
      el("div", { className: "k-stack" }, label("Agent reply blocks (kit.reply: header, plan, md, table, code, choice, end)"), reply)),
    el("div", { className: "k-stack", style: "margin-top:1rem" }, label("Composer toolbar (k-toolbar: ←/→ move focus, scrolls instead of wrapping)"), composerBar),
    el("div", { className: "k-row k-gap-2", style: "margin-top:1rem" }, label("Chat in a side panel (kit.drawer + kit.chatbox)"), btn("", "menu", "Open assistant", { id: "demo-chat-drawer", onclick: openDrawer })),
    el("div", { className: "k-grid k-cols-3", style: "margin-top:1rem" },
      el("div", { className: "k-stack" }, label("Tool lines (k-chat-tool, k-chat-failed)"), html('<div class="k-stack k-gap-1"><div class="k-chat-tool k-muted"><strong>Read</strong><span class="k-truncate">web/js/widgets/chatbox/log.js</span></div><div class="k-chat-tool k-muted k-chat-failed"><strong>Bash</strong><span class="k-truncate">go test ./...</span></div></div>')),
      el("div", { className: "k-stack" }, label("Approval card (k-chat-approval)"), html('<div class="k-card k-chat-approval" role="group" aria-label="Allow Bash?"><strong>Allow Bash?</strong><pre class="k-chat-cmd">git push origin main</pre><div class="k-row k-gap-2 k-end"><button class="k-btn k-btn-sm">Deny</button><button class="k-btn k-btn-primary k-btn-sm">Allow</button></div></div>')),
      el("div", { className: "k-stack" }, label("Error and empty state (k-alert, k-empty)"), html('<div class="k-alert k-alert-danger" role="alert">Connection lost. Retry in 5s.</div>'), el("div", { className: "k-empty", textContent: "Ask a question to start." }))));
}

function moreDemo() {
  const shake = btn("danger outline", null, "Shake", { onclick: () => { shake.classList.remove("k-fx-shake"); void shake.offsetWidth; shake.classList.add("k-fx-shake"); } });
  const toolbar = html(`<div class="k-toolbar" role="toolbar" aria-label="Editor" id="demo-toolbar">
    <button class="k-btn k-btn-sm k-btn-flat">${icon("undo").outerHTML}Undo</button>
    <span class="k-toolbar-sep"></span>
    <button class="k-btn k-btn-sm k-btn-toggle" aria-pressed="true">Bold</button>
    <button class="k-btn k-btn-sm k-btn-toggle" aria-pressed="false">Italic</button>
    <span class="k-toolbar-sep"></span>
    <input class="k-input k-input-sm k-toolbar-grow" placeholder="Find…" aria-label="Find">
    <button class="k-btn k-btn-sm k-toolbar-end">${icon("download").outerHTML}Export</button>
  </div>`);
  const row = (name, ...kids) => el("div", { className: "k-row k-wrap k-gap-2", style: "margin:6px 0" }, el("span", { className: "g-name" }, ...name.split("|").map((t, i) => el(i ? "code" : "b", { textContent: t }))), ...kids);
  return section("More controls",
    row("Toolbar|k-toolbar · k-toolbar-sep · -grow · -end", el("div", { className: "k-grow" }, toolbar)),
    row("Input states|k-input-success · k-input-flat", el("input", { className: "k-input k-input-success", style: "width:16rem", value: "valid@example.com", ariaLabel: "Valid" }), el("input", { className: "k-input k-input-flat", style: "width:16rem", placeholder: "Flat input", ariaLabel: "Flat" })),
    row("Copy button|kit.copyBtn", kit.copyBtn("Copy command", "go run ./cmd/dkit")),
    row("Text link|k-link", el("a", { className: "k-link", href: "#", textContent: "Open the docs", onclick: (e) => e.preventDefault() })),
    row("Truncate / clamp|k-truncate · k-clamp-2", el("span", { className: "k-truncate", style: "width:12rem", textContent: "A long path: /srv/data/projects/dkit/web/js/widgets/chatbox/index.js" }),
      el("span", { className: "k-clamp-2", style: "width:16rem", textContent: "Two lines at most: the rest of this sentence is cut off with an ellipsis once it runs past the second line of text." })),
    row("Spin / shake|k-fx-spin · k-fx-shake", el("span", { className: "k-fx-spin", style: "display:inline-flex" }, icon("refresh")), shake),
    el("div", { className: "k-grid k-cols-3", style: "margin-top:10px" },
      el("div", { className: "k-stack" }, label("Card parts (k-card-head, -title, -body, -foot)"),
        el("div", { className: "k-card" }, el("div", { className: "k-card-head" }, el("h3", { className: "k-card-title", textContent: "Deploy" }), iconBtn("flat sm k-end", "more", "More")),
          el("div", { className: "k-card-body", textContent: "Ship build 128 to production?" }),
          el("div", { className: "k-card-foot" }, btn("sm", null, "Cancel"), btn("primary sm", null, "Deploy")))),
      el("div", { className: "k-stack" }, label("Empty state (k-empty, k-empty-title)"),
        el("div", { className: "k-card" }, el("div", { className: "k-empty" }, el("div", { className: "k-empty-title", textContent: "No runs yet" }), "Start a run to see it here."))),
      el("div", { className: "k-stack" }, label("Log / output (k-log)"),
        el("pre", { className: "k-log", style: "margin:0;max-height:10rem", textContent: "$ go test ./...\nok   dkit/web     0.42s\nok   dkit/reply   0.08s\nFAIL dkit/chat    1.20s" }))),
    el("div", { className: "k-stack", style: "margin-top:10px" }, label("Split layout (k-split + k-split-grip: drag the line, double-click or Enter folds; data-k-split-key keeps it)"), splitDemo(),
      label("Side on the right with a rail (data-side=\"end\" data-rail)"), splitDemo(true),
      label("Stacked list/detail (narrow it under 52.5rem: data-pane shows one pane, [data-k-split-pane] buttons switch)"), paneDemo(),
      label("Tiling panes (kit.tiles: split right / down, close, drag the lines; layout() is JSON)"), tilesDemo()));
}

function paneDemo() {
  const btn = (to, text) => { const b = el("button", { className: "k-btn flat sm", textContent: text }); b.setAttribute("data-k-split-pane", to); return b; };
  const list = el("div", { className: "k-card k-pad k-row k-gap-2" }, el("span", { textContent: "List" }), btn("detail", "Open"));
  const detail = el("div", { className: "k-card k-pad k-row k-gap-2" }, btn("list", "Back"), el("span", { textContent: "Detail" }));
  return el("div", { className: "k-split-box", style: "resize:horizontal;overflow:auto;max-width:100%;width:26rem" },
    el("div", { className: "k-split", style: "--k-side:10rem", attrs: { "data-pane": "list" } }, list, detail));
}

function splitDemo(end) {
  const grip = el("div", { className: "k-split-grip", tabIndex: 0, attrs: { role: "separator", "aria-orientation": "vertical", "aria-label": "Resize side panel" } });
  const fold = iconBtn("flat sm", end ? "chevronRight" : "chevronLeft", "Fold side panel");
  fold.setAttribute("data-k-split-toggle", "");
  const sidePane = el("div", { className: "k-card k-pad", style: "overflow:hidden" }, end ? icon("info") : null, end ? null : "Side");
  const main = el("div", { className: "k-card k-pad k-row k-gap-2" }, fold, el("span", { textContent: "Main" }));
  const root = el("div", { id: end ? "demo-split-end" : "demo-split", className: "k-split", style: "--k-side:14rem;min-height:5rem",
    attrs: { "data-side": end ? "end" : null, "data-rail": end || null, "data-k-split-key": end ? null : "gallery" } },
    ...(end ? [main, sidePane] : [sidePane, main]), grip);
  kit.splitRestore(root);
  return root;
}

export const chatSections = () => [chatDemo(), moreDemo()];
