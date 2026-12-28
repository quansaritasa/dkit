// Skeleton demo: clones <template id="skeleton-demo"> into a gallery section; the button swaps placeholders for content.
import * as kit from "/kit/kit.js";

export function skeletonDemo() {
  const sec = document.createElement("section");
  sec.className = "k-card g-sec k-enter";
  sec.append(document.getElementById("skeleton-demo").content.cloneNode(true));
  const avatar = sec.querySelector("#skel-avatar"), text = sec.querySelector("#skel-text"), btn = sec.querySelector("#skel-toggle");
  let held = null;
  const load = () => { held = [kit.skeleton(avatar, { width: 56, height: 56, radius: 28 }), kit.skeleton(text, { variant: "lines", count: 4 })]; btn.textContent = "Loaded"; };
  btn.addEventListener("click", () => {
    if (held) { held.forEach((s) => s.destroy()); held = null; avatar.textContent = "AB"; text.textContent = "Content has landed."; btn.textContent = "Loading"; }
    else { avatar.textContent = ""; text.textContent = ""; load(); }
  });
  load();
  return sec;
}
