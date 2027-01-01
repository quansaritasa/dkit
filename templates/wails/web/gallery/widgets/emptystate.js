// Empty-state demo: clones <template id="emptystate-demo"> into a gallery section and fills the two frames.
import * as kit from "/kit/kit.js";

export function emptyStateDemo() {
  const sec = document.createElement("section");
  sec.className = "k-card g-sec k-enter";
  sec.append(document.getElementById("emptystate-demo").content.cloneNode(true));
  const a = sec.querySelector("#es-plain"), b = sec.querySelector("#es-action");
  kit.emptyState(a, { icon: "search", title: "No results", detail: "Try a different search term." });
  kit.emptyState(b, { symbol: "📭", title: "Inbox zero", detail: "New messages will show up here.", action: { label: "Compose", onClick: () => kit.toast && kit.toast("Compose") } });
  return sec;
}
