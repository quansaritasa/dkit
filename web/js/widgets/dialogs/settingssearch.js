// settingssearch.js — the search box on top of kit.settings. It searches every section's rows, not just the tab names:
// all sections render into the pane, rows that do not match hide, and the matched words are highlighted.
import { el, icon } from "../../base/dom.js";
import { t } from "../../base/text.js";
import { setForm } from "./setform.js";

const ROWS = ".k-set-row, .k-set-line, .k-set-card > :not(.k-set-row, .k-set-line), .k-set-group > :not(legend, .k-h3, .k-set-card)";
const HL = "k-set-find";
// fold case and accents so "che do" finds "Chế độ"
const fold = (s) => s.normalize("NFD").replace(/\p{M}/gu, "").replace(/đ/g, "d").replace(/Đ/g, "D").toLowerCase();
const has = (text, words) => { const t = fold(text); return words.every((w) => t.includes(w)); };
const rowText = (r) => [[...r.querySelectorAll(":scope > :is(.k-set-title, .k-set-desc), :scope > .k-set-text")].map((x) => x.textContent).join(" ") || r.textContent, r.getAttribute("aria-label"),
  ...[...r.querySelectorAll("[aria-label], [placeholder]")].map((c) => c.getAttribute("aria-label") || c.getAttribute("placeholder"))].join(" ");

// settingsSearch({ sections, pane, list, items, show, current }) -> { bar, input, clear }
// list: the nav list; items: Map of section id -> nav button. show(id) opens a section; current() is the open section's id.
export function settingsSearch({ sections, pane, list, items, show, current, onStart }) {
  const input = el("input", { type: "search", className: "k-input k-input-sm", placeholder: t("searchSettings"), ariaLabel: t("searchSettings"), autocomplete: "off", spellcheck: false });
  const bar = el("div", { className: "k-win-search" }, el("label", { className: "k-input-icon" }, icon("search"), input));
  let hits = null, words = [], timer, frame, watch;

  function start() {
    if (onStart) onStart();
    const root = setForm("k-gap-6");
    hits = sections.map((s) => {
      const open = el("button", { type: "button", className: "k-btn k-btn-sm k-btn-flat", textContent: t("open"), onclick: () => { clear(); show(s.id); } });
      const head = el("div", { className: "k-set-hit-head" }, el("h2", { className: "k-h2", textContent: s.title || s.label }), open);
      const out = s.render ? s.render() : "";
      const block = el("section", { className: "k-stack k-gap-4 k-set-hit", attrs: { "data-id": s.id } }, head, out);
      root.append(block);
      const destroy = typeof s.destroy === "function" ? () => s.destroy() : out && typeof out.destroy === "function" ? () => out.destroy() : null;
      return { s, block, destroy, ctx: [s.label, s.title, s.desc, s.group].filter(Boolean).join(" ") };
    });
    root.append(el("p", { className: "k-muted k-set-none", hidden: true }));
    pane.replaceChildren(root);
    watch = new MutationObserver(() => { cancelAnimationFrame(frame); frame = requestAnimationFrame(apply); }); // sections that fill in later get filtered too
    watch.observe(root, { childList: true, subtree: true });
  }

  function apply() {
    if (!hits) return;
    let any = false;
    for (const { s, block, ctx } of hits) {
      const content = [...block.children].slice(1);
      const rows = [...block.querySelectorAll(ROWS)].filter((r) => !r.parentElement.closest(".k-set-row, .k-set-line"));
      for (const e of [...content, ...rows, ...block.querySelectorAll(".k-set-group, .k-set-card")]) e.hidden = false;
      let shown = 0;
      if (has(ctx, words)) shown = 1;
      else if (!rows.length) { const ok = has(ctx + " " + content.map((c) => c.textContent).join(" "), words); for (const c of content) c.hidden = !ok; shown = +ok; }
      else {
        for (const g of block.querySelectorAll(".k-set-group")) {
          const gctx = ctx + " " + (g.querySelector(":scope > :is(legend, .k-h3)")?.textContent || "");
          const whole = has(gctx, words);
          let n = 0;
          for (const r of g.querySelectorAll(ROWS)) { if (!rows.includes(r)) continue; r.hidden = !whole && !has(gctx + " " + rowText(r), words); n += !r.hidden; }
          for (const c of g.querySelectorAll(".k-set-card")) c.hidden = ![...c.children].some((r) => !r.hidden);
          g.hidden = !n; shown += n;
        }
        for (const r of rows) if (!r.closest(".k-set-group")) { r.hidden = !has(ctx + " " + rowText(r), words); shown += !r.hidden; }
      }
      block.hidden = !shown;
      items.get(s.id).hidden = !shown;
      any ||= !!shown;
    }
    const none = pane.querySelector(".k-set-none");
    none.hidden = any;
    const msg = `No settings match “${input.value.trim()}”`;
    if (none.textContent !== msg) none.textContent = msg; // a change here is a mutation, so only write when it differs
    navTitles();
    mark();
  }

  function navTitles() { // a nav group title or line hides when none of its sections are left
    const head = ".k-win-nav-title, .k-win-nav-sep";
    for (const t of list.querySelectorAll(head)) {
      let n = t.nextElementSibling, any = false;
      while (n && !n.matches(head)) { any ||= !n.hidden; n = n.nextElementSibling; }
      t.hidden = !any;
    }
  }

  function mark() { // highlight matched words with the CSS Custom Highlight API; no DOM is changed
    if (!globalThis.CSS?.highlights) return;
    const ranges = [];
    if (hits && words.length) {
      const walk = document.createTreeWalker(pane, NodeFilter.SHOW_TEXT, { acceptNode: (n) => (n.parentElement.closest("[hidden], option, textarea, script, style") ? 2 : 1) });
      for (let n; (n = walk.nextNode()); ) {
        let flat = "", at = [];
        for (let i = 0; i < n.data.length; i++) { const f = fold(n.data[i]); flat += f; for (let k = 0; k < f.length; k++) at.push(i); }
        at.push(n.data.length);
        for (const w of words) for (let i = flat.indexOf(w); i >= 0; i = flat.indexOf(w, i + w.length)) {
          const r = new Range(); r.setStart(n, at[i]); r.setEnd(n, at[i + w.length - 1] + 1); ranges.push(r);
        }
      }
    }
    if (ranges.length) CSS.highlights.set(HL, new Highlight(...ranges)); else CSS.highlights.delete(HL);
  }

  function clear() {
    clearTimeout(timer);
    cancelAnimationFrame(frame); frame = 0;
    input.value = ""; words = [];
    if (!hits) return;
    const prev = hits; hits = null;
    if (watch) { watch.disconnect(); watch = null; }
    for (const h of prev) if (h.destroy) { try { h.destroy(); } catch { /* ignore */ } }
    for (const b of items.values()) b.hidden = false;
    navTitles(); mark();
  }

  input.oninput = () => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      words = fold(input.value).split(/\s+/).filter(Boolean);
      if (!words.length) { const id = current(); clear(); show(id); return; }
      if (!hits) start();
      for (const b of items.values()) b.removeAttribute("aria-current");
      apply();
      pane.scrollTop = 0;
    }, 80);
  };
  input.onkeydown = (e) => { if (e.key === "Escape" && input.value) { e.stopPropagation(); input.value = ""; input.oninput(); } }; // first Esc clears, the next closes
  const jump = (id) => hits?.find((h) => h.s.id === id)?.block.scrollIntoView({ block: "start" });
  return { bar, input, clear, searching: () => !!hits, jump };
}
