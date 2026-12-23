// hud.js — kit.hudFrame(panel): draws the chamfered edge and corner dots into a .k-hud-panel's empty <svg class="k-hud-frame">.
// SVG points take no CSS units, so the chamfer (--k-hud-cut, any CSS length) is measured in px and redrawn on resize.
const NS = "http://www.w3.org/2000/svg";
const DOT = 1.6; // corner dot radius, hairline-class (svg user space = css px)

const make = (tag, cls) => { const n = document.createElementNS(NS, tag); if (cls) n.setAttribute("class", cls); return n; };

// Resolve a CSS length (rem, em, px...) to px by letting the browser lay out a probe.
function cutPx(panel) {
  const probe = document.createElement("div");
  probe.style.cssText = "position:absolute;visibility:hidden;pointer-events:none;width:var(--k-hud-cut)";
  panel.append(probe);
  const px = probe.getBoundingClientRect().width;
  probe.remove();
  return px;
}

export function hudFrame(panel) {
  const svg = panel.querySelector(".k-hud-frame");
  if (!svg) throw new Error("hudFrame: panel needs an <svg class=\"k-hud-frame\">");
  const edge = make("polygon", "k-hud-edge");
  const dots = [make("circle"), make("circle")];
  svg.replaceChildren(edge, ...dots);
  dots.forEach(d => d.setAttribute("r", DOT));

  const draw = () => {
    const w = panel.offsetWidth, h = panel.offsetHeight, c = Math.min(cutPx(panel), w / 2, h / 2);
    svg.setAttribute("width", w); svg.setAttribute("height", h);
    edge.setAttribute("points", [[c, 0], [w, 0], [w, h - c], [w - c, h], [0, h], [0, c]].map(p => p.join(",")).join(" "));
    // dots sit on the two chamfer ends
    [[c, 0], [0, c]].forEach(([x, y], i) => { dots[i].setAttribute("cx", x); dots[i].setAttribute("cy", y); });
  };
  draw();
  const ro = new ResizeObserver(draw);
  ro.observe(panel);
  return { destroy() { ro.disconnect(); svg.replaceChildren(); } };
}
