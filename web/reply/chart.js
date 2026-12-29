// chart.js — a reply's chart block: options weighed on two measures, one dot each (Go side: go/reply Point). Dots take the
// --k-chart-N colours in point order, never cycled, and carry a direct label plus a legend, so colour is never the only key.
// Hover or focus shows the note; with onChoice, a point that has a value is a button that sends it, like a choice option.
import { el } from "./deps.js";

const NS = "http://www.w3.org/2000/svg";
const MAXC = 8; // --k-reply-c1..8 (reply.css); a ninth point reuses no colour, it is drawn grey
const V = { w: 760, h: 440, l: 44, r: 16, t: 14, b: 46 };

function svg(name, attrs = {}, parent) {
  const n = document.createElementNS(NS, name);
  for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
  parent?.append(n);
  return n;
}

export const colour = (i) => (i < MAXC ? `var(--k-reply-c${i + 1})` : "var(--k-faint)"); // reply.css: a is green
const name = (p) => p.label + (p.pick ? " ★" : "");

// ticks are five even steps from 0 to max, rounded for the axis text.
export const ticks = (max) => Array.from({ length: 6 }, (_, i) => Math.round((max * i / 5) * 100) / 100);

// nudge spreads labels that would print on top of each other: points closer than gap px get their labels moved apart.
export function nudge(pts, gap = 15) {
  const out = pts.map(() => 0);
  const order = pts.map((p, i) => i).sort((a, b) => pts[a].y - pts[b].y);
  for (let k = 1; k < order.length; k++) {
    const a = pts[order[k - 1]], b = pts[order[k]];
    if (Math.abs(a.x - b.x) < 120 && b.y + out[order[k]] - (a.y + out[order[k - 1]]) < gap) out[order[k]] = a.y + out[order[k - 1]] + gap - b.y;
  }
  return out;
}

export function chart(b, onChoice) {
  const max = b.max > 0 ? b.max : 10, pts = b.points || [];
  const W = V.w - V.l - V.r, H = V.h - V.t - V.b;
  const X = (v) => V.l + (Math.max(0, Math.min(max, v)) / max) * W, Y = (v) => V.t + H - (Math.max(0, Math.min(max, v)) / max) * H;
  const tip = el("div", { className: "k-reply-chart-tip", hidden: true });
  const root = svg("svg", { class: "k-reply-chart-plot", viewBox: `0 0 ${V.w} ${V.h}`, role: "img", "aria-label": `${b.y || "y"} against ${b.x || "x"}` });

  const grid = svg("g", { class: "k-reply-chart-grid" }, root);
  for (const v of ticks(max)) {
    svg("line", { x1: X(v), x2: X(v), y1: V.t, y2: V.t + H }, grid);
    svg("line", { x1: V.l, x2: V.l + W, y1: Y(v), y2: Y(v) }, grid);
    svg("text", { x: X(v), y: V.t + H + 16, "text-anchor": "middle" }, root).textContent = v;
    svg("text", { x: V.l - 8, y: Y(v) + 4, "text-anchor": "end" }, root).textContent = v;
  }
  svg("text", { class: "k-reply-chart-axis", x: V.l + W / 2, y: V.h - 6, "text-anchor": "middle" }, root).textContent = (b.x || "") + " →";
  svg("text", { class: "k-reply-chart-axis", x: 12, y: V.t + H / 2, "text-anchor": "middle", transform: `rotate(-90 12 ${V.t + H / 2})` }, root).textContent = (b.y || "") + " →";

  const at = pts.map((p) => ({ x: X(p.x), y: Y(p.y) })), dy = nudge(at);
  const show = (p, e) => {
    tip.replaceChildren(el("strong", { textContent: name(p) }), el("div", { textContent: `${b.x || "x"} ${p.x} · ${b.y || "y"} ${p.y}` }),
      p.note ? el("div", { textContent: p.note }) : "", p.value && onChoice ? el("div", { className: "k-reply-chart-hint", textContent: "Click to choose" }) : "");
    const r = box.getBoundingClientRect(), s = root.getBoundingClientRect(), k = s.width / V.w;
    tip.style.left = `${s.left - r.left + e.x * k + 14}px`;
    tip.style.top = `${s.top - r.top + e.y * k - 8}px`;
    tip.hidden = false;
  };
  const send = (p) => p.value && onChoice && onChoice(p.value);

  pts.forEach((p, i) => {
    const live = !!(p.value && onChoice), right = at[i].x > V.l + W * 0.68;
    const g = svg("g", { class: "k-reply-chart-point" + (live ? " k-live" : "") + (p.pick ? " k-pick" : ""), style: `--c:${colour(i)}` }, root);
    if (live) { g.setAttribute("tabindex", "0"); g.setAttribute("role", "button"); g.setAttribute("aria-label", `Choose ${p.label}`); }
    svg("circle", { class: "k-reply-chart-hit", cx: at[i].x, cy: at[i].y, r: 18 }, g);
    if (p.pick) svg("circle", { class: "k-reply-chart-ring", cx: at[i].x, cy: at[i].y, r: 12 }, g);
    svg("circle", { class: "k-reply-chart-dot", cx: at[i].x, cy: at[i].y, r: 7 }, g);
    svg("text", { class: "k-reply-chart-label", x: at[i].x + (right ? -14 : 14), y: at[i].y + 4 + dy[i], "text-anchor": right ? "end" : "start" }, g).textContent = name(p);
    g.addEventListener("pointerenter", () => show(p, at[i]));
    g.addEventListener("focus", () => show(p, at[i]));
    g.addEventListener("pointerleave", () => { tip.hidden = true; });
    g.addEventListener("blur", () => { tip.hidden = true; });
    g.addEventListener("click", () => send(p));
    g.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); send(p); } });
  });

  const legend = el("div", { className: "k-row k-gap-2 k-reply-chart-legend" }, ...pts.map((p, i) => {
    const sw = el("i", { className: "k-reply-chart-swatch" });
    sw.style.background = colour(i);
    return p.value && onChoice
      ? el("button", { type: "button", className: "k-btn k-btn-xs k-btn-flat" + (p.pick ? " k-btn-primary" : ""), onclick: () => send(p) }, sw, name(p))
      : el("span", { className: "k-reply-chart-key" }, sw, name(p));
  }));
  const box = el("div", { className: "k-reply-chart" }, b.text ? el("div", { className: "k-reply-question", textContent: b.text }) : "", legend, root, tip);
  return box;
}
