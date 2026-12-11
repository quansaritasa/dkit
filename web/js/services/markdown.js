// markdown.js — kit.markdown: cached md-editor view, plain text without the kit/md pack.
import { el } from "../base/dom.js";

const MD_CACHE_MAX = 64;
const mdCache = new Map();
export function markdown(key, text, props) {
  const hit = mdCache.get(key);
  if (hit && hit.text === text) {
    mdCache.delete(key);
    mdCache.set(key, hit);
    return hit.node;
  }
  const node = el("div", { className: "md-view", ...props });
  if (mdCache.size >= MD_CACHE_MAX) mdCache.delete(mdCache.keys().next().value);
  mdCache.set(key, { text, node });
  if (window.MdEditor) window.MdEditor.mount(node, text, { docPath: location.href }).catch((e) => { console.error("markdown render failed", e); node.textContent = text; });
  else node.textContent = text;
  return node;
}
