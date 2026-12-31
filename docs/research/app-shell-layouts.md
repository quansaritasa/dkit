# App-shell layouts audit

Research only. No CSS or behaviour changed. Sources: `web/css/layout.css` (`.k-shell`, `.k-split`, `.k-drawer`, `.k-navbar`, the one shell `@media`), `web/css/nav.css`, `web/css/widgets/tabbar.css`, `web/css/widgets/window.css` (`kit.settings`, `.k-win-nav`), `web/js/widgets/sidebar.js`, `split.js`, `templates/wails/web/gallery-app.html` (the only template with a real shell; electron, tauri and vite-react ship a bare page).

Compared with Material 3 canonical layouts (list-detail, supporting pane, feed) and window size classes: compact < 600dp, medium 600-839dp, expanded 840-1199dp, large 1200dp and up (1dp = 1px = 0.0625rem at the 16px root).

## What dkit has today

| Piece | Class / API | Behaviour with width |
|---|---|---|
| Shell row | `.k-shell` (+ `.k-shell-page`) | Flex row, sidebar + column. No breakpoint. |
| Sidebar | `.k-sidebar`, `kit.sidebar(root, collapsed?)`, grip | 15rem, folds to a 3.5rem icon rail on `data-collapsed`. Only the user, a toggle or a drag changes it. |
| Top bar | `.k-navbar`, `.k-navbar-flush` | Wraps nothing, hides nothing. The template hides labels with its own `@media (max-width: 40em)`. |
| Drawer | `.k-drawer`, `kit.drawer()` | Off-canvas panel, 4 sides, `min(w, 90vw)`. Open by call or `[open]`. Not tied to the sidebar. |
| Split | `.k-split` (`data-side`, `data-collapsed`, `data-rail`), grip | List-detail shape. Self-limits with `--k-split-main`. Stacks to one column at `max-width: 56.25em` (900px). |
| Tabs | `.k-tabs`, `kit.tabbar` (`.k-tabbar`, `.k-tabbar-v`) | Top strip scrolls on overflow, or a vertical rail. Document tabs, not app nav. |
| Settings | `kit.settings`, `.k-win-set`, `.k-win-nav` | 15rem nav + pane. At `max-width: 40em` nav goes on top (40% max height), rows stack. |
| Screen | `.k-screen` | `100dvh` column. At `56.25em` it drops to `height: auto`. |
| Dialog / window | `.k-dialog`, `.k-win` | `40em` rule: nearly full-screen. |

Breakpoints in use: `40em` (640px) in form, filter, overlay, window (four files) and the wails template; the gallery pages add `48rem` (gallery-forms.html:28) and `64em` (gallery.html:49); `56.25em` (900px) in layout.css. Nothing uses `@container` or `container-type` (grep of `web/css`: no hit).

## Per size class: nav pattern and what is missing

| Class | Width | dkit nav pattern today | What is missing |
|---|---|---|---|
| Compact | < 600px | Sidebar stays 15rem beside content (no rule). Settings nav stacks on top at 640px. Template hides some navbar labels. | Bottom nav bar or modal drawer for the sidebar. No auto-collapse. The shell template has no phone layout: the sidebar eats the screen. No `.k-navbar` hamburger wiring to `kit.drawer()`. |
| Medium | 600-839px | Same sidebar, user-toggled. `.k-split` stacks only below 900px, so 600-899px is stacked, 900px+ is two-pane. | Nav rail as the default (the `data-collapsed` rail exists but must be set by app code). Rail with a label under each icon is not offered. Split side is not an overlay. |
| Expanded | 840-1199px | Sidebar expanded or rail by user choice. `.k-split` two-pane from 900px (so 840-899px is still stacked). | A rule that picks rail vs full by width. A supporting pane that is optional (e.g. second `.k-split` that hides first). |
| Large | 1200px+ | Full sidebar + split. Content is full width. | Permanent drawer is the same as the sidebar, fine. No max content width / centred feed column helper, no three-pane (nav + list + detail) recipe. |

## Pane collapse and stacking

| Layout | dkit way | Gap |
|---|---|---|
| List-detail | `.k-split`: side + main. Below 900px both stack in one column; a collapsed non-rail side is `display: none`. | Stacked means list and detail both visible and scrolled together. M3 shows one pane at a time and navigates between them (no back affordance, no `data-pane="detail"` state). |
| Supporting pane | `.k-split[data-side="end"]` with grip and rail. | Same stacking rule: the supporting pane lands below the main, not in a sheet or drawer. |
| Feed | `.k-grid.k-cols-auto` (auto-fill) or `.k-stack`. | No max-width centred column; `.k-cols-2/3/4` collapse to 1 column at 900px with no middle step (a 4-column grid jumps to 1). |
| Nav + content | `.k-shell` with `.k-sidebar`. | Sidebar never stacks or becomes a drawer. |
| Settings | `.k-win-nav` goes on top at 640px. | Works, but it is its own breakpoint; it does not reuse the shell rule. |

## Container query vs viewport media query

Where the viewport is the wrong measure today:

- `kit.settings` lives in a dialog or a window. A 640px viewport rule does not fire when the window is narrow on a wide screen; `.k-win-nav` stays 15rem inside a 400px window.
- `.k-split` inside a narrow dialog or a docked pane uses the viewport width (900px), so it stays two-pane in a 300px box.
- `.k-cols-N` grids inside a sidebar pane or inset card use viewport width too.
- Desktop hosts (Wails, Electron, Tauri) resize windows freely and embed kit panes, so the container is the shell, not the screen.

Verdict: yes, a container query on the shell can replace the viewport queries for `.k-shell`, `.k-split`, `.k-cols-*` and the settings nav. Support: `@container` size queries are baseline in WebKit/Safari 16, Chrome 105, Firefox 110, which covers every host webview dkit targets. Costs and limits:

- A container with `container-type: inline-size` establishes containment, so it cannot size itself from its children. The shell needs a definite width (it already fills the page: `.k-shell-page` is `100dvh`, full width).
- Container queries cannot style the container itself. Styles for the shell element must target its children, or use a wrapper (`.k-shell` outer, inner row).
- `@container` conditions are not custom properties-aware: `em` units inside refer to the container's font-size, so use `rem` thresholds. Write breakpoints as tokens in a comment and repeat them, since `@container (min-width: var(...))` is invalid.
- `100vw`/`100dvw` caps in `.k-dialog` and `.k-drawer` stay viewport-based on purpose (they are overlays against the screen), so the `40em` rule in `overlay.css` should remain a media query.
- Keep a `@media` fallback only for the page root: the page itself still needs one for `.k-screen` height.

## Gap table

| # | Gap | Size classes | Fix idea | Cost |
|---|---|---|---|---|
| 1 | Sidebar has no responsive mode | compact, medium | Shell `data-nav="auto"`: drawer on compact, rail on medium, full on expanded+ | New CSS + small JS; keeps `kit.sidebar()` |
| 2 | No bottom nav bar | compact | `.k-navbar-bottom` / `.k-tabs-bar` variant reusing `.k-tab` with icon above label | New component, optional |
| 3 | List-detail stacks both panes | compact, medium | `[data-pane="list"|"detail"]` state on `.k-split`, back button via `kit.split.show()` | New attr + JS |
| 4 | Supporting pane has no sheet mode | compact, medium | Below the threshold, show the end side as `.k-drawer-right` or bottom sheet | Reuse drawer |
| 5 | Unrelated breakpoints (40em, 56.25em in CSS; 48rem, 64em in gallery templates) | all | One token set: 37.5rem / 52.5rem / 75rem container thresholds | Doc + CSS, no public name breaks |
| 6 | Viewport media queries inside embedded panes | all | `container-type: inline-size` on `.k-shell`, `.k-split`, `.k-win-set-main` | Small, testable in browser |
| 7 | Grid jumps 4 -> 1 column | medium | `.k-cols-N` step to 2 columns first | CSS only |
| 8 | No feed container (max width + gutters) | large | `.k-page` / `.k-feed` with `max-inline-size` + auto margins | New helper |
| 9 | Template shell has no phone layout, own `@media` | compact | Move the rule into kit CSS; template keeps markup only | Template + CSS |
| 10 | Tabbar vertical rail is not a nav rail | medium | Document that `.k-tabbar-v` is for documents; use `.k-sidebar[data-collapsed]` for nav | Doc only |
| 11 | Toggle button wiring | compact | `[data-k-sidebar-toggle]` exists today (sidebar.js:13, gallery-app.html:83); extend it to open the drawer form when the sidebar is in drawer mode | JS in sidebar.js |

## Proposed shell API

Markup stays plain HTML; one attribute drives the behaviour, size classes come from the shell's own width.

```html
<div class="k-shell k-shell-page" data-nav="auto">
  <aside class="k-sidebar k-sidebar-flush" id="app-nav">...</aside>
  <div class="k-stack k-fill">
    <nav class="k-navbar k-navbar-flush">
      <button data-k-sidebar-toggle aria-controls="app-nav">...</button>
    </nav>
    <main class="k-split" data-side="end" data-pane="list">...</main>
  </div>
</div>
```

| Attribute | Values | Meaning |
|---|---|---|
| `.k-shell[data-nav]` | `auto` (default off), `drawer`, `rail`, `full` | `auto`: compact = drawer, medium = rail, expanded and up = full. A fixed value pins it. |
| `.k-shell[data-size]` | set by JS from the shell width: `compact`, `medium`, `expanded`, `large` | Read-only hook for CSS and app code. Optional, since CSS can use `@container` directly. |
| `.k-split[data-pane]` | `list`, `detail` | Which pane shows when the split is stacked (compact/medium). Ignored when two-pane. |
| `kit.shell(root).size` | string | Current size class. |
| `kit.shell(root).nav(mode)` | `drawer` / `rail` / `full` | Imperative override. |
| `kit.split(root).show("detail")` | pane name | Switch the stacked pane and move focus. |

Thresholds (container inline size, rem so they follow the root font): compact < 37.5rem, medium 37.5-52.4rem, expanded 52.5-74.9rem, large 75rem and up. These are the M3 dp values at a 16px root.

CSS shape (sketch, not applied):

```css
.k-shell { container: k-shell / inline-size }
@container k-shell (max-width: 37.4rem) { .k-shell[data-nav="auto"] > .k-sidebar { /* drawer */ } }
@container k-shell (min-width: 37.5rem) and (max-width: 52.4rem) { /* rail */ }
```

Order of work (smallest first, each reversible): gap 7 (grid step), 5 + 6 (tokens and container on the shell), 1 + 11 (auto nav), 3 + 4 (pane state), 2 + 8 (new components), 9 (template).

## Questions for the owner

- `container-type: inline-size` applies layout containment, which makes the container the containing block for `position: fixed` descendants. A `.k-drawer` (fixed, `inset: 0`) inside `.k-shell` would then fill the shell, not the viewport. Keep drawers and dialogs outside the shell element, or open them in the top layer. Verify in a prototype.
- Public names: none of the proposed attributes collides with an existing class or `kit.*` name (checked `sidebar`, `split`, `drawer`).
