// backend.js — the default chatbox backend: the "chat/*" routes of kit.BindChat.
// A non-Go app passes its own object of the same shape.
import { call, on } from "../../base/transport.js";

export const chatBackend = {
  modes: () => call("chat/modes", {}),
  open: (mode, args) => call("chat/open", { mode, args }),
  send: (mode, args, text) => call("chat/send", { mode, args, text }),
  stop: (thread) => call("chat/stop", { thread }),
  approve: (thread, request, allow) => call("chat/approve", { thread, request, allow }),
  reset: (mode, args) => call("chat/reset", { mode, args }),
  setPrompt: (mode, prompt) => call("chat/prompt", { mode, prompt }),
  subscribe: (fn) => on("chat:event", fn),
};
