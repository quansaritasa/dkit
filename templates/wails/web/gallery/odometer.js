// Odometer demo: clones <template id="odometer-demo"> into a gallery section and wires its buttons.
import * as kit from "/kit/kit.js";

export function odometerDemo() {
  const sec = document.createElement("section");
  sec.className = "k-card g-sec k-enter";
  sec.append(document.getElementById("odometer-demo").content.cloneNode(true));
  const big = kit.odometer(sec.querySelector("#odo-big"), { value: 12840, columns: 7 });
  const fixed = kit.odometer(sec.querySelector("#odo-small"), { value: 42, columns: 3 });
  const step = (d) => { big.set(big.current + d); fixed.set(fixed.current + Math.sign(d)); };
  sec.querySelector("#odo-up").addEventListener("click", () => step(1 + Math.floor(Math.random() * 900)));
  sec.querySelector("#odo-down").addEventListener("click", () => step(-(1 + Math.floor(Math.random() * 900))));
  return sec;
}
