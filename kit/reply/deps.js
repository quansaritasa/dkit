// deps.js — the only door from the reply pack into the rest of dkit. Moving the pack to its own repo means
// re-pointing these three imports (to "/kit/kit.js", or to local copies); nothing else in web/reply/ reaches outside.
export { el } from "../js/base/dom.js";
export { markdown } from "../js/services/markdown.js";
export { copyBtn } from "../js/services/clipboard.js";
