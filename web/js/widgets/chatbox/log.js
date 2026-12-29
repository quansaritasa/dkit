// log.js — the message list of kit.chatbox: user and agent bubbles, tool lines, approval cards, errors.
import { btn, el } from "../../base/dom.js";

const PAINT_MS = 100;

// Agent text is markdown when the app loads the kit/md pack (marked, DOMPurify, md-editor), else plain.
// The new render is built aside and swapped in whole, so a streaming reply does not flash.
function paint(row, was, stick) {
  const version = ++row.version;
  const plain = () => { row.node.textContent = row.text; stick(was); };
  if (!window.MdEditor) return plain();
  const next = el("div", { className: "md-view" });
  window.MdEditor.mount(next, row.text, { docPath: location.href })
    .then(() => { if (row.version === version) { row.node.replaceChildren(next); stick(was); } })
    .catch((e) => { console.error("markdown render failed", e); if (row.version === version) plain(); });
}

// chatLog(node, { onApprove(request, allow), onLink(href), empty }) -> { add, delta, endReply, toolEnd, clear }
export function chatLog(node, { onApprove, onLink, empty }) {
  let reply = null; // the agent bubble still growing
  const tools = new Map();
  const pinned = () => node.scrollHeight - node.scrollTop - node.clientHeight < 40;
  const stick = (was) => { if (was) node.scrollTop = node.scrollHeight; };

  // A link in a reply must not replace the app's page.
  node.addEventListener("click", (e) => {
    const a = e.target instanceof Element ? e.target.closest("a[href]") : null;
    if (!a) return;
    e.preventDefault();
    if (/^https?:/i.test(a.href)) onLink(a.href);
  });

  const push = (child) => {
    const was = pinned();
    node.querySelector(".k-chat-empty")?.remove();
    node.append(child);
    stick(was);
    return child;
  };

  function endReply() {
    if (!reply) return;
    clearTimeout(reply.timer);
    node.removeAttribute("aria-busy");
    paint(reply, pinned(), stick);
    reply = null;
  }

  function delta(text) {
    if (!reply) { node.setAttribute("aria-busy", "true"); reply = { text: "", version: 0, timer: 0, node: push(el("div", { className: "k-chat-bot" })) }; }
    const row = reply;
    row.text += text;
    if (row.timer) return;
    row.timer = setTimeout(() => {
      const was = pinned();
      row.timer = 0;
      paint(row, was, stick);
    }, PAINT_MS);
  }

  function approval(m) {
    const card = el("div", { className: "k-card k-chat-approval", attrs: { role: "group", "aria-label": `Allow ${m.name}?` } });
    const answer = (allow) => async () => {
      for (const b of card.querySelectorAll("button")) b.disabled = true;
      if (await onApprove(m.request, allow)) card.querySelector(".k-row").replaceWith(el("div", { className: "k-muted k-small k-end", textContent: allow ? "Allowed" : "Denied" }));
      else for (const b of card.querySelectorAll("button")) b.disabled = false;
    };
    const allow = btn("primary sm", null, "Allow"), deny = btn("sm", null, "Deny");
    allow.onclick = answer(true);
    deny.onclick = answer(false);
    card.append(el("strong", { textContent: `Allow ${m.name}?` }), el("pre", { className: "k-chat-cmd", textContent: m.text }),
      el("div", { className: "k-row k-gap-2 k-end" }, deny, allow));
    push(card);
  }

  // add puts one stored or live row ({ role, text, name, id, request }) at the end.
  function add(m) {
    endReply();
    if (m.role === "user") push(el("div", { className: "k-bubble k-bubble-me k-chat-user", textContent: m.text }));
    else if (m.role === "bot") { delta(m.text); endReply(); }
    else if (m.role === "tool") {
      const line = el("div", { className: "k-chat-tool k-muted" }, el("strong", { textContent: m.name }), el("span", { className: "k-truncate", textContent: m.text, title: m.text }));
      if (m.id) tools.set(m.id, line);
      push(line);
    } else if (m.role === "approval") approval(m);
    else push(el("div", { className: m.role === "error" ? "k-alert k-alert-danger" : "k-muted k-small", attrs: { role: m.role === "error" ? "alert" : null }, textContent: m.text }));
  }

  function clear(note = empty) {
    if (reply) { clearTimeout(reply.timer); reply.version++; }
    reply = null;
    node.removeAttribute("aria-busy");
    tools.clear();
    node.replaceChildren(el("div", { className: "k-empty k-chat-empty", textContent: note }));
  }

  return { add, delta, endReply, clear, toolEnd: (id, failed) => tools.get(id)?.classList.toggle("k-chat-failed", !!failed) };
}
