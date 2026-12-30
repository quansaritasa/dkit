// chrome.js — the head and foot look every overlay takes (dialog, drawer, popover, menu, folder picker, remote connect).
// The look lives in CSS vars on the head and foot rows themselves, so it never leaks into an overlay opened inside this one.
// The same vars set on :root or a skin restyle every overlay at once: --k-head-line, --k-head-bg, --k-head-ink, --k-foot-line, --k-foot-bg, --k-foot-ink.
const LINE = "var(--k-bw) solid var(--k-border)";

function paint(node, part, line, bg, ink) {
  if (!node) return;
  if (line != null) node.style.setProperty(`--k-${part}-line`, line ? LINE : "none");
  if (bg) node.style.setProperty(`--k-${part}-bg`, bg);
  if (ink) node.style.setProperty(`--k-${part}-ink`, ink);
}

// chrome(head, foot, { line, headBg, headInk, footLine, footBg, footInk }): line (under the head) is on by default, footLine (over the buttons) off.
// chrome.head: false is read by each builder, which then leaves the head out.
export function chrome(head, foot, c = {}) {
  paint(head, "head", c.line, c.headBg, c.headInk);
  paint(foot, "foot", c.footLine, c.footBg, c.footInk);
}
