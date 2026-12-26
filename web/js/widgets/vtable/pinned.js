// pinned.js — vtable rows that stay put above (pinTop) and below (pinBottom) the scrolling rows: totals, summaries.
// They reuse the column cells, so widths, pinned columns and format() match. They take no selection, editing or onRow.
// The top group sticks under the header; the bottom group sticks to the bottom once the rows overflow, else it follows the last row.
import { el } from "../../base/dom.js";

export function pinnable(ctx) {
  const { body, sizer, cols, root } = ctx;
  const group = (side) => el("div", { className: `k-vtable-pinned k-vtable-pinned-${side}`, attrs: { role: "rowgroup", hidden: "" } });
  const top = group("top"), bottom = group("bottom");
  body.insertBefore(top, sizer);
  body.append(bottom);
  let rows = { top: [], bottom: [] };

  const rowEl = (r, side, j) => el("div", { className: "k-vtable-row", attrs: { role: "row" } },
    ...cols.map((c, k) => ctx.cell(c.key == null ? {} : c, k, r, `${side[0]}${j}`))); // a column with no key is the select checkbox: blank here

  function draw() {
    for (const [side, node] of [["top", top], ["bottom", bottom]]) {
      node.replaceChildren(...rows[side].map((r, j) => rowEl(r, side, j)));
      node.hidden = !rows[side].length;
    }
    ctx.pinTop = rows.top.length;
    ctx.pinned = rows.top.length + rows.bottom.length;
    body.style.scrollPaddingTop = `calc(${1 + ctx.pinTop} * var(--k-vtable-row))`;
    body.style.scrollPaddingBottom = `calc(${rows.bottom.length} * var(--k-vtable-row))`;
  }

  // Row numbers for assistive tech: header 1, then top rows, the data rows, the bottom rows.
  function sync() {
    const n = ctx.view.length;
    root.setAttribute("aria-rowcount", n + 1 + ctx.pinned);
    [...top.children].forEach((tr, j) => tr.setAttribute("aria-rowindex", j + 2));
    [...bottom.children].forEach((tr, j) => tr.setAttribute("aria-rowindex", n + ctx.pinTop + 2 + j));
  }

  rows = { top: ctx.opts.pinTop || [], bottom: ctx.opts.pinBottom || [] };
  draw();
  return {
    sync,
    api: { setPinned(next = {}) { rows = { top: next.top ?? rows.top, bottom: next.bottom ?? rows.bottom }; draw(); ctx.reset(); } },
  };
}
