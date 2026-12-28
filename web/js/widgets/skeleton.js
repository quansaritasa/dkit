// skeleton.js — kit.skeleton(target, opts): a loading placeholder, one block or a few text lines.
// The placeholder is aria-hidden; the target (the region that will be filled) gets aria-busy="true" until
// destroy() removes the last placeholder. Pass busy:false to leave aria-busy to the page.
const px = (v) => (typeof v === "number" ? v + "px" : v);
const SEL = ".k-skeleton, .k-skeleton-lines";

export function skeleton(target, opts = {}) {
  const host = typeof target === "string" ? document.querySelector(target) : target;
  if (!host) throw new Error("skeleton: target not found");
  const el = document.createElement("div");
  el.setAttribute("aria-hidden", "true");
  const set = (k, v) => { if (v != null) el.style.setProperty(k, px(v)); };
  if (opts.variant === "lines") {
    el.className = "k-skeleton-lines";
    const n = Math.min(20, Math.max(1, Math.round(Number(opts.count)) || 3));
    for (let i = 0; i < n; i++) { const l = document.createElement("div"); l.className = "k-skeleton"; el.append(l); }
    set("--k-skel-lh", opts.lineHeight); set("--k-skel-gap", opts.gap); set("--k-skel-w", opts.width);
    set("--k-skel-r", opts.radius);
  } else {
    el.className = "k-skeleton";
    set("--k-skel-w", opts.width); set("--k-skel-h", opts.height); set("--k-skel-r", opts.radius);
  }
  host.append(el);
  if (opts.busy !== false) host.setAttribute("aria-busy", "true");
  return {
    el,
    destroy() {
      el.remove();
      if (opts.busy !== false && !host.querySelector(SEL)) host.removeAttribute("aria-busy");
    },
  };
}
