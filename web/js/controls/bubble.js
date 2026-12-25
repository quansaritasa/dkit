// bubble.js — chat bubble with a movable tip, typing dots and a grow-in effect (styles in css/lists.css).
import { el, mods } from "../base/dom.js";
import { t } from "../base/text.js";

// bubble({ text, me, tip: "top" | "bottom" | "left" | "right", at: "30%" | "2rem", end, typing, delay })
//   at: center of the tip along its edge (default: nearest the corner); "center" = 50%; a number is rem; end: count at from the bottom/right.
//   The tip never sits on a rounded corner: at is clamped to the straight part of the edge.
//   typing: true shows dots until .say(text); a number shows dots for that many ms, then text.
//   delay: ms before the bubble grows in (stagger a thread).
// Returns the element; .say(text) swaps the dots (or old text) for text and plays the grow-in again (and cancels a pending typing timer).
//   .cancel() stops the typing timer without changing the bubble.
const TIPS = ["top", "bottom", "left", "right"];
export function bubble({ text = "", me = false, tip = "", at = "", end = false, typing = false, delay = 0 } = {}) {
  if (!TIPS.includes(tip)) tip = "";
  const words = [me && "me", tip && "tip-" + tip, tip && at === "center" && "tip-center", tip && end && "tip-end", "in"];
  const b = el("div", { className: mods("k-bubble", words.filter(Boolean).join(" ")) });
  if (tip && at !== "" && at !== "center") b.style.setProperty("--k-bubble-at", typeof at === "number" ? at + "rem" : at);
  if (delay) b.style.setProperty("--k-bubble-delay", delay + "ms");
  let timer = 0;
  b.cancel = () => { clearTimeout(timer); timer = 0; };
  b.say = (t) => {
    b.cancel();
    b.classList.remove("k-bubble-typing", "k-bubble-in");
    b.removeAttribute("aria-busy");
    b.style.removeProperty("--k-bubble-delay");
    b.textContent = t;
    void b.offsetWidth; // restart the grow-in animation
    b.classList.add("k-bubble-in");
  };
  if (!typing) b.textContent = text;
  else {
    b.classList.add("k-bubble-typing");
    b.setAttribute("aria-busy", "true");
    b.append(...[0, 1, 2].map(() => el("i", { attrs: { "aria-hidden": "true" } })), el("span", { className: "k-sr-only", textContent: t("typing") }));
    if (typeof typing === "number") timer = setTimeout(() => b.say(text), delay + typing);
  }
  return b;
}
