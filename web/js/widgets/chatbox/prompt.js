// prompt.js — the system prompt editor of kit.chatbox.
import { el } from "../../base/dom.js";
import { dialog } from "../../services/dialog.js";

// editPrompt(mode) -> the new prompt, "" to restore the app's default, null when canceled.
export async function editPrompt(mode) {
  const text = el("textarea", { className: "k-textarea k-chat-prompt", value: mode.prompt ?? "", rows: 12, attrs: { "aria-label": "System prompt" } });
  const v = await dialog({
    title: `System prompt: ${mode.label}`,
    size: "lg",
    body: el("div", { className: "k-stack k-gap-2" }, text,
      el("div", { className: "k-muted k-small", textContent: "Applies from your next message. Saved for this app only." })),
    buttons: [{ label: "Reset to default", value: "reset" }, { label: "Cancel", value: null }, { label: "Save", value: "save", variants: "primary" }],
  });
  if (v === "reset") return "";
  return v === "save" ? text.value : null;
}
