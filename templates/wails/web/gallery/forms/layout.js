// Layout and forms demo: clones <template id="layout-demo"> (markup lives in gallery.html) and wires the form.
import { validate } from "./validate.js";

export function layoutDemo() {
  const sec = document.createElement("section");
  sec.className = "k-card g-sec k-enter";
  sec.append(document.getElementById("layout-demo").content.cloneNode(true));
  validate(sec.querySelector("#demo-form"), sec.querySelector("#demo-form-status"));
  return sec;
}
