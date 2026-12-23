// HUD demo: clones <template id="hud-demo"> into a gallery section and draws each panel's edge.
import * as kit from "./kit/kit.js";

export function hudDemo() {
  const sec = document.createElement("section");
  sec.className = "k-card g-sec k-enter";
  sec.append(document.getElementById("hud-demo").content.cloneNode(true));
  sec.querySelectorAll(".k-hud-panel").forEach((p) => kit.hudFrame(p));
  return sec;
}
