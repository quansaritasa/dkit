// index.js — kit.chatbox: an embeddable AI chat. The app supplies the backend (kit.BindChat by default);
// the box owns the message list, the composer, the mode buttons and the system prompt editor.
import { btn, el, iconBtn } from "../../base/dom.js";
import { toast } from "../../services/toast.js";
import { chatBackend } from "./backend.js";
import { chatLog } from "./log.js";
import { editPrompt } from "./prompt.js";

export { chatBackend };

// kit.chatbox(node, {
//   backend,            // default: kit.chatBackend
//   mode,               // first mode id; default: the backend's first
//   args,               // object, or (mode) => object | string. A string says why the mode cannot be used yet.
//   placeholder, empty, onLink(href)
// }) -> { show({ mode, args }), destroy() }
// Call show() again when the subject changes (another repo, another run); the same subject is not reloaded.
export function chatbox(node, opts = {}) {
  const backend = opts.backend || chatBackend;
  let args = opts.args || {}, mode = opts.mode || "", modes = [];
  let thread = "", key = "", busy = false, ready = false, seq = 0, loaded = null, destroyed = false, resetting = false;

  const tabs = el("div", { className: "k-row k-gap-1 k-grow", attrs: { role: "group", "aria-label": "Chat mode" } });
  const promptBtn = iconBtn("flat sm", "settings", "System prompt");
  const newBtn = iconBtn("flat sm", "plus", "New chat");
  const list = el("div", { className: "k-chat-log", attrs: { role: "log", "aria-live": "polite" } });
  const input = el("textarea", { className: "k-textarea k-chat-input", rows: 2, placeholder: opts.placeholder || "Message the agent. Enter sends, Shift+Enter adds a line.", attrs: { "aria-label": "Message" } });
  const send = btn("primary", null, "Send"), stop = btn("", "stop", "Stop", { hidden: true });
  node.classList.add("k-chat");
  node.replaceChildren(el("div", { className: "k-row k-gap-2 k-chat-head" }, tabs, promptBtn, newBtn), list,
    el("div", { className: "k-row k-gap-2 k-chat-composer" }, input, send, stop));

  const fail = (e) => toast(e?.message || String(e), "danger");
  const log = chatLog(list, {
    empty: opts.empty || "Ask a question to start.",
    onLink: opts.onLink || ((href) => window.open(href, "_blank", "noopener")),
    onApprove: (request, allow) => backend.approve(thread, request, allow).then(() => true, (e) => { fail(e); return false; }),
  });

  const setBusy = (on) => {
    busy = on;
    send.hidden = on;
    stop.hidden = !on;
    newBtn.disabled = on || !ready || resetting;
  };
  const argsOf = () => (typeof args === "function" ? args(mode) : args);
  const paintTabs = () => tabs.replaceChildren(...(modes.length > 1 ? modes : []).map((m) => {
    const b = btn("sm", null, m.label, { attrs: { "aria-pressed": String(m.id === mode), "data-mode": m.id } });
    b.onclick = () => { show({ mode: m.id }); tabs.querySelector(`[data-mode="${CSS.escape(m.id)}"]`)?.focus?.({ preventScroll: true }); };
    return b;
  }));

  // load replaces the list with the stored conversation of the current mode and args.
  async function load() {
    const mine = ++seq, a = argsOf();
    thread = "";
    loaded = null;
    resetting = false;
    ready = false;
    setBusy(false);
    paintTabs();
    const blocked = typeof a === "string";
    input.disabled = send.disabled = newBtn.disabled = true;
    if (blocked) return log.clear(a);
    log.clear();
    try {
      const c = await backend.open(mode, a);
      if (mine !== seq) return; // the subject changed while this one loaded
      thread = c.thread;
      loaded = { mode, args: a };
      ready = true;
      input.disabled = send.disabled = false;
      for (const row of c.rows || []) log.add(row);
      setBusy(c.busy);
    } catch (e) {
      if (mine !== seq) return;
      key = ""; // the next show() tries again
      log.add({ role: "error", text: e.message || String(e) });
    }
  }

  function show(next = {}) {
    if ("mode" in next && next.mode) mode = next.mode;
    if ("args" in next) args = next.args;
    if (!modes.length) return;
    const k = JSON.stringify([mode, argsOf()]);
    if (k === key) return;
    key = k;
    return load();
  }

  async function submit() {
    const text = input.value;
    if (busy || !ready || resetting || !loaded || !text.trim()) return;
    const mine = seq, sent = loaded;
    input.value = "";
    log.add({ role: "user", text });
    setBusy(true);
    try {
      await backend.send(sent.mode, sent.args, text);
    } catch (e) {
      if (mine !== seq) return;
      setBusy(false);
      if (!input.value) input.value = text;
      log.add({ role: "error", text: e.message || String(e) });
    }
  }

  const off = backend.subscribe((ev) => {
    if (!thread || ev.thread !== thread) return;
    if (ev.kind === "delta") log.delta(ev.text);
    else if (ev.kind === "tool") log.add({ ...ev, role: "tool" });
    else if (ev.kind === "tool_end") log.toolEnd(ev.id, ev.failed);
    else if (ev.kind === "approval") log.add({ ...ev, role: "approval" });
    else {
      log.endReply();
      if (ev.kind === "error") log.add({ role: "error", text: ev.text });
      else if (ev.stopped) log.add({ role: "note", text: "Stopped." });
      for (const b of list.querySelectorAll(".k-chat-approval button")) b.disabled = true;
      setBusy(false);
    }
  });

  send.onclick = submit;
  stop.onclick = () => backend.stop(thread).catch(fail);
  input.addEventListener("keydown", (e) => {
    if (e.key !== "Enter" || e.shiftKey || e.isComposing) return;
    e.preventDefault();
    submit();
  });
  const setResetting = (on) => {
    resetting = on;
    input.disabled = send.disabled = on || !ready;
    newBtn.disabled = on || busy || !ready;
  };
  newBtn.onclick = () => {
    if (!loaded || resetting) return;
    const mine = seq;
    setResetting(true);
    backend.reset(loaded.mode, loaded.args).then(() => {
      if (mine !== seq) return;
      log.clear();
      setResetting(false);
      input.focus();
    }, (e) => {
      if (mine !== seq) return;
      setResetting(false);
      fail(e);
    });
  };
  promptBtn.onclick = async () => {
    const m = modes.find((x) => x.id === mode);
    const text = m && await editPrompt(m);
    if (destroyed || text === null || text === undefined) return;
    try { const next = await backend.setPrompt(m.id, text); if (!destroyed) modes = next; } catch (e) { if (!destroyed) fail(e); }
  };

  promptBtn.disabled = true;
  input.disabled = send.disabled = newBtn.disabled = true;
  Promise.resolve(backend.modes()).then((m) => {
    if (destroyed) return;
    modes = m;
    if (!modes.some((x) => x.id === mode)) mode = modes[0]?.id || "";
    promptBtn.disabled = !mode;
    show();
  }, (e) => { if (!destroyed) log.add({ role: "error", text: e.message || String(e) }); });

  return { show, destroy: () => { destroyed = true; seq++; log.clear(); off?.(); node.classList.remove("k-chat"); node.replaceChildren(); } };
}
