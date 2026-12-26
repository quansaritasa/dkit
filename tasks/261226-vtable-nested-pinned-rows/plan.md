# Plan: vtable nested rows and pinned rows

Source: `docs/research/rows.md` — the two data-row features most grids have and `vtable` lacks.

## Goal

- **Nested rows**: a row can hold child rows; a toggle in the first data column expands or folds them (AG Grid tree data, TanStack `subRows`, Ant `children`).
- **Pinned rows**: rows that stay at the top or bottom while the body scrolls — totals, summaries (AG Grid `pinnedTopRowData` / `pinnedBottomRowData`, Ant summary).

## Constraints

- `web/js/widgets/vtable/index.js` is at 200 lines. Each feature goes in its own module (`tree.js`, `pinned.js`) wired through `ctx` hooks, like `select.js`, `edit.js` and `resize.js`.
- Virtualization stays: the body still renders a flat window of `ctx.view`, one fixed row height.
- Selection keeps working by `rowKey`; nested rows need `rowKey` to stay stable across expand/fold.

## API (proposal)

```ts
opts.children?: (row: R) => R[] | undefined   // nested rows; default none
opts.expanded?: unknown[]                     // row keys open at start
opts.pinTop?: R[]                             // rows above the body, below the head
opts.pinBottom?: R[]                          // rows below the body
el.expand(key), el.collapse(key), el.expandAll(), el.collapseAll()
el.setPinned({ top?, bottom? })
event "toggle" detail { row, open }
```

Field names follow existing vtable words (`pin` for columns, `rowKey`, `setRows`). `children` is a function, not a field name, so any row shape works.

## Steps

1. **tree.js**: flatten `rows` into `ctx.view` as `{ row, depth, hasKids }` only for open branches; sorting sorts siblings within each parent. Exposes `ctx.rowOf(i)` so `select.js`, `edit.js` and `onRow` keep getting plain rows.
2. **Toggle cell**: indent by `--k-vtable-depth` (rem), chevron button in the first data column; ArrowRight opens, ArrowLeft folds or jumps to parent; `aria-level`, `aria-expanded`, `aria-setsize`, `aria-posinset` on rows (`role="treegrid"` when nested).
3. **pinned.js**: two `role="rowgroup"` blocks reusing `rowEl`, `position: sticky` top (under the head) and bottom inside `.k-vtable-body`, sharing pinned-column `left` offsets. Not selectable, not editable; counted in `aria-rowcount`.
4. **CSS** in the vtable stylesheet: depth indent, chevron, pinned row background and border; check all skins (classic, wire, soft, ink, geo, dense).
5. **Spec**: add options, methods, `toggle` event, parts and checks to `web/spec/widgets/vtable.kit.json`; update `kit.d.ts`.
6. **Tests**: `tests/widgets/vtable_test.py` — expand/fold, keyboard, selection across fold, sort within parents, 100k flattened rows stay fast, pinned rows stay put on scroll and line up with pinned columns.
7. **Gallery**: one nested + totals demo.

## Open questions

- Lazy children (load on expand) — leave for later unless a host needs it now.
- Row grouping by a column value (AG Grid style) — out of scope; a host can build groups and pass them as `children`.

## Progress

- Iteration 1: plan written.
- Iteration 2: built as planned, except no `expandAll`/`collapseAll` and no pinned-row keyboard access (see `docs/decisions.md`, 2026-12-26). Keyboard moved to `keys.js`. Tests: `tests/widgets/vtable_rows_test.py` and spec checks.
