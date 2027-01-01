# 261231-layout

Ship the user-facing layout work decided in `docs/decisions.md` (2026-12-31 rows), sourced from `docs/research/`.

## Scope, in order

1. Container-query layout changes (narrow-window behaviour without media queries).
2. Page-shell grid.
3. Auto-nav shell (nav collapses on a narrow window).
4. "Pick a layout" guide in `docs/reference.md` — which layout to reach for, for an outside user.
5. Copyable layout recipes gallery page.
6. Layout contracts in `control-spec.md`.

## Out of scope

- Phone-first patterns (bottom nav bar, `.k-feed`, template phone layout, coarse-pointer density step, `clamp()` display type) — dropped.
- Internal-only refactors (gap-for-margin, join/footer merge, dialog/toast motion, settings-window grid, mac density fold, anchor positioning, drawer on `<dialog>`) — postponed.

Source: owner picked option 1 ("Layout work") on 2026-12-31.
