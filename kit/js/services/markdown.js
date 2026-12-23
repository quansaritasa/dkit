// markdown.js — kit.markdown: cached md-editor view, plain text without the kit/md pack.
import { el } from "../base/dom.js";

const MD_CACHE_MAX = 64;
const MATTER = /^\uFEFF?---\r?\n([\s\S]*?)\r?\n---[ \t]*(?:\r?\n|$)/;

// frontmatterBlock turns a leading --- block into a yaml code fence using a fence longer than any backtick run inside y.
export const frontmatterBlock = (text) => String(text ?? "").replace(MATTER, (_, y) => {
  const max = (y.match(/`+/g) || []).reduce((m, s) => Math.max(m, s.length), 2);
  const fence = "`".repeat(max + 1);
  return fence + "yaml\n" + y + "\n" + fence + "\n\n";
});

// props.frontmatter: "block" shows a leading --- block as a yaml code block; the default leaves the text to md-editor. The rest of props goes to the element.
const mdCache = new Map();
export function markdown(key, text, props) {
  const str = String(text ?? "");
  const { frontmatter, ...rest } = props || {};
  const mode = frontmatter === "block" ? "block" : "";
  const hit = mdCache.get(key);
  if (hit && hit.text === str && hit.mode === mode && !hit.node.isConnected) {
    mdCache.delete(key);
    mdCache.set(key, hit);
    return hit.node;
  }
  const node = el("div", { className: "md-view", ...rest });
  if (mdCache.size >= MD_CACHE_MAX) mdCache.delete(mdCache.keys().next().value);
  mdCache.set(key, { text: str, mode, node });
  if (window.MdEditor) window.MdEditor.mount(node, mode ? frontmatterBlock(str) : str, { docPath: location.href }).catch((e) => { console.error("markdown render failed", e); node.textContent = str; });
  else node.textContent = str;
  return node;
}
