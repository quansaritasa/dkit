// Stand-in backend so `npm run dev` works in a browser tab. Same routes as templates/electron.
// Inside Electron or Tauri window.dkit / window.__TAURI__ exist: nothing is replaced.
import { setTransport } from "@quansaritasa/dkit";

const items = [{ text: "Read the README", status: "done" }, { text: "Replace these routes", status: "new" }];
const routes = {
  items: () => items,
  "items/add": ({ text }) => {
    text = String(text || "").trim();
    if (!text) throw new Error("text is empty");
    items.push({ text, status: "new" });
    return items;
  },
};

export function transport() {
  if (window.dkit || window.__TAURI__) return;
  setTransport({
    name: "mock",
    call: async (method, args) => {
      if (!routes[method]) throw new Error("no route " + method);
      return structuredClone(routes[method](args));
    },
    listen() {},
  });
}
