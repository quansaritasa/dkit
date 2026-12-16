// markdown.js — kit.markdown: cached md-editor view, plain text without the kit/md pack.
import { el } from "../base/dom.js";

const MD_CACHE_MAX = 64;
const MATTER = /^\uFEFF?---\r?\n([\s\S]*?)\r?\n---[ \t]*(?:\r?\n|$)/;

// frontmatterBlock turns a leading --- block into a yaml code fence. md-editor otherwise reads it as a document header (title plus a flat meta list), which mangles SKILL.md-style notes.
export const frontmatterBlock = (text) => text.replace(MATTER, (_, y) => "```yaml\n" + y + "\n```\n\n");

// props.frontmatter: "block" shows a leading --- block as a yaml code block; the default keeps md-editor's header look. The rest of props goes to the element.
const mdCache = new Map();
export function markdown(key, text, props) {
  const { frontmatter, ...rest } = props || {};
  const hit = mdCache.get(key);
  if (hit && hit.text === text) {
    mdCache.delete(key);
    mdCache.set(key, hit);
    return hit.node;
  }
  const node = el("div", { className: "md-view", ...rest });
  if (mdCache.size >= MD_CACHE_MAX) mdCache.delete(mdCache.keys().next().value);
  mdCache.set(key, { text, node });
  if (window.MdEditor) window.MdEditor.mount(node, frontmatter === "block" ? frontmatterBlock(text) : text, { docPath: location.href }).catch((e) => { console.error("markdown render failed", e); node.textContent = text; });
  else node.textContent = text;
  return node;
}
