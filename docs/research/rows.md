# Rows in popular UI libraries

Research, 2026-12-26. Written from each library's public docs as known at the time, not re-checked live — confirm an exact default before relying on it.

"Row" means two different things. dkit has both:

- **Layout row** — children side by side. dkit: `.k-row` (`web/css/layout.css`).
- **Data row** — one record in a table or grid. dkit: `kit.table`, `kit.vtable`.

## Layout rows

Two schools:

1. **Grid row** — a `Row` holds `Col`s on a fixed column count with gutters. Older style: Bootstrap, Ant Design, Element Plus, Vuetify, Quasar.
2. **Inline stack** — a flex row of any children with a `gap`. Newer style: MUI `Stack`, Mantine `Group`, Chakra `HStack`, Polaris `InlineStack`, Atlassian `Inline`, Primer `Stack`.

The trend is toward the second, with a separate `Grid` for real columns. Polaris renamed `HorizontalStack` to `InlineStack`; MUI Grid v2 dropped `item`. Newer systems use logical names (*inline* = row, *block* = stack) so names stay right in RTL.

| Library | Row primitive | Columns | Gap | Cross-axis default | Wraps by default |
|---|---|---|---|---|---|
| Bootstrap | `.row` + `.col-*` | 12 | `g-*` gutters | stretch | yes |
| Ant Design | `<Row>` + `<Col span>` | 24 | `gutter` [h, v] | top | yes (`wrap`) |
| Element Plus / Vuetify | `el-row` / `v-row` + col | 24 / 12 | `gutter` / `dense`, `no-gutters` | stretch | yes |
| MUI | `Stack direction="row"`; `Grid` v2 | Grid: 12 | `spacing` | stretch | no |
| Mantine | `Group`; `Grid` | Grid: 12 | `gap` token | center | yes |
| Chakra | `HStack` / `Flex` / `Wrap` | — | `spacing` / `gap` | center | no (`Wrap` does) |
| Polaris | `InlineStack` | — | `gap` token | `blockAlign` | yes |
| Atlassian | `Inline` | — | `space` token | `alignBlock` | opt-in `shouldWrap` |
| Tailwind / shadcn | `flex` utilities | — | `gap-*` | stretch | no |
| **dkit** | `.k-row` | — (`.k-cols-*`) | `.k-gap-N` (own element only) | center | no (`.k-wrap`) |

Common knobs: gap from a spacing scale, main-axis justify, cross-axis align, wrap, a child that grows.

### Where dkit stands

dkit already covers every common knob with helper classes: `.k-gap-0..6`, `.k-wrap`, `.k-between`, `.k-end`, `.k-center`, `.k-top`, `.k-grow`. No Row/Col grid is needed — `.k-cols-*` is the column grid, matching where the libraries are heading.

One fix came out of this: `.k-end` and `.k-navbar-end` pushed themselves right with `margin-left: auto`, which is wrong in RTL. They now use `margin-inline-start: auto`.

## Data rows

| Concept | AG Grid | TanStack Table | MUI DataGrid | Ant Table | dkit vtable |
|---|---|---|---|---|---|
| Stable identity | `getRowId` | `getRowId` | `getRowId` | `rowKey` | `rowKey` |
| Row source | row models: client, infinite, server, viewport | `get*RowModel()` pipeline | `rows` + server mode | `dataSource` | `rows` + `setRows` |
| Selection | `rowSelection` | `row.getIsSelected()` | `checkboxSelection` | `rowSelection` | `select`, `checkbox`, `onSelect` |
| Activate | `onRowClicked` | user wires it | `onRowClick` | `onRow` | `onRow` |
| Nesting | tree data, grouping | `subRows`, `getExpandedRowModel` | tree data (Pro) | `expandable`, `children` | `children(row)`, `expand`/`collapse` |
| Pinned rows | top / bottom | row pinning | pinned rows (Pro) | summary row | `pinTop`, `pinBottom`, `setPinned` |
| Height | `rowHeight`, auto | headless | `rowHeight`, `density` | `size` | fixed rem (virtualized) |

### Where dkit stands

Identity, selection and activation match the industry. The two common features that were missing, **nested rows** (`children`) and **pinned summary rows** (`pinTop` / `pinBottom`), were added on 2026-12-26. Plan: `tasks/261226-vtable-nested-pinned-rows/plan.md`.
