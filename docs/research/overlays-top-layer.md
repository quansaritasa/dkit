# Overlays and the native top layer

Research only: no behaviour changes. Audit of `web/` overlays against the popover attribute, `<dialog>.showModal()`, CSS anchor positioning and `@starting-style`.

## Finding in one line

Most of the top layer is already in use. `kit.dialog` uses `showModal()`; tooltip, toast, menu and popover use `popover="manual"` when the browser has it. What is left is **JS positioning** (`float.js`, `tooltip.js`), **JS outside-click/Esc dismiss** (`closeOn`), **keyframe-only enter/exit**, and the **drawer, window and fab**, which still rely on `z-index`.

## Support in the two hosts

WKWebView (Wails/macOS) follows the OS Safari/WebKit, not an app-pinned engine. WebView2 (Windows) is evergreen Chromium unless the host pins a fixed runtime. Versions below are from memory: recheck on caniuse/MDN before relying on one.

| Feature | WebKit (macOS) | WebView2 (Chromium) | Note |
|---|---|---|---|
| `<dialog>` + `showModal()` | Safari 15.4 | Chrome 37 | safe everywhere |
| `popover` attribute, `showPopover()` | Safari 17.0 (macOS 14+) | Chrome 114 | kit already feature-detects it |
| `popover="auto"` light dismiss | Safari 17.0 | Chrome 114 | auto closes sibling popovers, nested ones stay |
| `@starting-style`, `transition-behavior: allow-discrete` | Safari 17.5 / 17.4 | Chrome 117 | enter and exit of `display`/top-layer |
| `overlay` transition property | not in WebKit | Chrome 117 | exit animation of a top-layer node is Chromium-only without a JS wait |
| CSS anchor positioning (`anchor-name`, `position-anchor`, `position-area`, `position-try-fallbacks`) | Safari 26 (version from memory, unverified) | Chrome 125, `position-area` 129 | the gating feature |
| `dialog closedby`, invoker `command`/`commandfor` | Safari 26.x | Chrome 134 / 135 | newer; optional |

The floor is the WKWebView version in the user's installed system WebKit, not the OS release: Safari updates may reach macOS 14 and 15 (unverified, check Apple's Safari 26 compatibility list). Keep an `@supports (position-anchor: --a)` fallback for older WebKit. That sets the floor for any migration below.

## Per overlay

| Overlay | Current approach | Native replacement | Risk |
|---|---|---|---|
| `dialog.js` (`kit.dialog`, `confirm`) | `<dialog>` + `showModal()`: top layer, inert page, native Esc (`oncancel` routed to `done(null)`) and focus trap. Backdrop click via `closeOutside`. Enter key by a capture listener. No scroll lock (page behind can still scroll by chaining). Enter animation `k-pop`, exit is instant (`d.close(); d.remove()`). | Already native. Add `@starting-style` + `transition` for enter, and an exit class awaited before `close()`. Scroll lock: `body:has(dialog:modal) { overflow: hidden }`. `closedby="any"` could replace `closeOutside` later. | Low |
| `dialogwin.js` (move, resize) | Pointer capture on the head; offset kept in inline `translate`; resize grip rewrites width/height and re-corrects translate. No z-index. | Nothing replaces it: drag and resize have no native form. Top layer already covers stacking. | None (keep) |
| `tooltip.js` | `popover="manual"` appended inside the nearest `<dialog>` (else inert); `place()` measures and sets `left/top` in JS with a flip and clamp; hide on scroll, click, Esc. | `anchor-name` on the owner (set per hover) + `position-anchor` and `position-area: top` with `position-try-fallbacks: flip-block`. Removes `place()` and the scroll-hide. Needs a unique anchor name per owner, or `anchor(--x)` via inline style. Enter via `@starting-style`. | Medium: needs a JS fallback where anchors are missing, and keeps the 8px gap and edge clamp semantics |
| `toast.js` | Host `div` as `popover="manual"`, re-shown (`hidePopover` then `showPopover`) on every toast so it stays above a newly opened modal dialog. Fixed corner by CSS. Exit via `k-toast-out` keyframe and `animationend`. | Positioning is plain CSS already; no anchor needed. Exit could use `transition` + `@starting-style`, but the keyframe works in WebKit today. The re-raise trick stays: there is no native "raise to top". | Low, small gain |
| `controls/menu/index.js`, `popover.js`, `float.js` | `popover="manual"` + `position: fixed`, `z-index: 1100` as fallback; `place(node, anchorRect, align)` measures and flips (up, left/right, `side` for submenus, RTL aware); `closeOn` does outside pointerdown, Esc stack, resize and scroll dismiss, and a `owners` map for nested menus; appended inside the anchor's `<dialog>` so it is not inert. | Placement: `position-anchor` + `position-area` (`bottom span-right`, `inline-end` for submenus) + `position-try-fallbacks: flip-block, flip-inline`. Dismiss: `popover="auto"` gives outside click, Esc and nested handling, and drops `escStack` and `owners`. Keyboard roving and focus return stay in JS. | High: three behaviours change at once (placement, dismiss, nesting), tests depend on exact coordinates, and `auto` closes the toast host and tooltip unless they stay `manual` |
| `widgets/dialogs/*` (palette, folderpicker, remoteconnect, pickpath, setform) | All are `kit.dialog` or a `<dialog class="k-dialog">` with a modifier class (`margin: 12dvh auto auto`, own `::backdrop` colour). | Inherit whatever `dialog.js` gains. | Low |
| `controls/drawer.js` | Not a `<dialog>`: `position: fixed; z-index: 900` layer, `role="dialog" aria-modal`, hand-written Tab trap and Esc, `open` attribute toggles a `transform` transition, restores focus. Yields Esc/Tab when a `dialog:modal` is open. | `<dialog>` + `showModal()` gives top layer, inert page and focus trap; slide-in by `@starting-style` on `transform`. Drops the trap code and the z-index. Cost: `::backdrop` replaces the `::before` blur, and resize grip and `data-max` need re-checking. | Medium |
| `widgets/window.js` (`kit.win`) | In-page window, `role="dialog"`; modal flag only sets `aria-modal`, no real modality; Esc handler skips when a modal dialog or visible menu is open. | Modal windows could be `<dialog>`; non-modal ones must stay in flow (they are movable page content, not overlays). | Medium for modal, none for non-modal |
| `base/winhead.js`, `base/chrome.js` (shared head/foot chrome) | Plain markup and CSS custom properties; border-radius inherited from the box (`:is(.k-dialog, .k-popover) > .k-win-head`). Tooltips on the head buttons use `data-tip`. | No top-layer concern. Only the `k-popover`/`k-dialog` radius selectors need updating if the box element type changes (for example drawer to `<dialog>`). | None |
| `.k-fab` (`controls.css`) | `position: fixed; z-index: 800`, no JS. Sits under drawer (900), menus (1100), toasts (1200). Any open modal dialog covers it (top layer). | Nothing to gain; it is persistent page chrome, not an overlay. A `popover` would hide it from layout when closed. | None (keep) |

## z-index inventory

fab 800, drawer 900, tree drag ghost 1000, CSS tooltip fallback 1000, menu and popover 1100, toast host 1200. Once a node is in the top layer its z-index is ignored; the numbers only matter for the non-popover fallbacks and for the drawer and fab. Stacking inside the top layer is by open order, which is why `toast.js` re-opens its host.

## Constraints to carry into any migration

1. **Inert behind a modal dialog.** A menu or popover opened from a dialog must be a child of it, as today (`anchor.closest("dialog")`). Anchor positioning does not change that.
2. **No-support fallback.** Keep the measured `place()` as the fallback behind `@supports (position-area: top)`; older system WebKit does not get it. Two code paths stay until the WebKit floor moves.
3. **`popover="auto"` is not `manual`.** Light dismiss closes other `auto` popovers; tooltip and toast must stay `manual`. A menu opened from a menu must nest in the DOM to survive.
4. **Exit animation.** `@starting-style` covers enter only. Exit in WebKit needs `transition-behavior: allow-discrete` (17.4) and still hides `display` at the end; without `overlay`, a top-layer node can drop out early. Keep the JS wait (`animationend`, 400ms timer) for toast and dialog.
5. **Hosts.** Electron and Tauri macOS run the same engine rules; only the engine version differs. Check each host's webview before enabling anchors.

## Recommended order

1. **Dialog polish** (`dialog.js`, the `widgets/dialogs` it feeds): `@starting-style` enter, exit class awaited before `close()`, `body:has(dialog:modal)` scroll lock. Already native, no new support floor. Risk low.
2. **Toast exit** to transition + `@starting-style`: optional, low gain. Do it with step 1 only if the same CSS pattern is reused.
3. **Tooltip** onto anchor positioning with the current `place()` as the fallback. Self-contained, no dismiss logic, easiest place to prove the `@supports` split on both hosts.
4. **Drawer** onto `<dialog>`: removes the hand-written focus trap and z-index 900. Medium; needs its own visual check on resize and maximize.
5. **Menu and popover** last: anchor placement first (keep `closeOn`), then `popover="auto"` as a separate change. High risk, biggest code removal (`float.js`).
6. **Leave alone:** `dialogwin.js`, `.k-fab`, `winhead.js`, `chrome.js`, non-modal `kit.win`.

## Open questions for the owner

- What is the lowest WebKit (Safari) version dkit must support? Anchor-positioning WebKit only would make the fallback path unnecessary; older versions keep it.
- Do the Electron and Tauri hosts need to match WKWebView behaviour, or only Wails?
