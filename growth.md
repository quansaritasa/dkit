# Growth plan

Status: **plan**. Today the repo has 0 stars, no description and no topics, so nobody can find it.
A repo trends because of one striking demo, not because of a long feature list.

## Pitch

> Port your Electron app to a 10 MB native app — and get skins for free.

Measure the size and RAM numbers on a real demo app before publishing them.

## What users gain by moving an app to dkit

| # | Gain | What the user gets | Built on |
|---|---|---|---|
| 1 | Smaller app | Electron → Wails: ~150 MB → ~10–15 MB binary, much less RAM (estimate) | `go/kitwails` |
| 2 | Any host | the same page runs on Wails, Electron, Tauri and a browser | transport contract |
| 3 | Any backend language | Go, Rust and Node are only handlers; switching stacks keeps the UI | `contract.json` (see `port-app.md`) |
| 4 | Skins and themes for free | the original look is kept, and 5 skins × 9 themes come on top | `data-skin`, `kit.theme` |
| 5 | No build step | plain CSS/JS, no framework; still works with React | `templates/vite-react` |
| 6 | Accessibility built in | WAI-ARIA, keyboard, touch, WCAG 2.2: passes enterprise audits | `ui-control` standards |
| 7 | Large data | 100k+ row tables and trees, virtualized | `kit.vtable`, `kit.tree` |
| 8 | Phone access | scan a QR code to use the desktop app remotely | `kit.remoteconnect` |
| 9 | Proven complete ports | ported / mismatch / missing report plus pixel diff | `port-app.md` |
| 10 | Agent-maintainable | clear spec and skills, so an agent extends the app the dkit way | `skills/`, `AGENTS.md` |
| 11 | Real desktop features | tray, native dialogs, title bar, folder picker | `go/kitwails` |

## Quick wins (one day)

- [x] Repo description and topics: `electron`, `wails`, `tauri`, `ui-kit`, `desktop`, `go`, `css`
- [x] README hero GIF: one app switching through 5 skins in 5 seconds (`scripts/hero_gif.py`)
- [x] Badges: Go reference, CI, license (npm badge once `@quansaritasa/dkit` is published)
- [ ] `npm create dkit@latest` scaffolder: under a minute from discovery to running app. Built in
  `packages/create-dkit/`; waits for `create-dkit`, `@quansaritasa/dkit` and `@quansaritasa/dkit-electron` on npm
- [x] One-line CDN `<link>` / `<script>` in the README (jsDelivr from GitHub tags; npm CDN once published)

## The demo that makes it trend

- Port 2–3 well-known **open-source** Electron apps (licence permitting) to Wails with dkit.
- Publish a before/after table: binary size, RAM, startup time, number of skins.
- Title shape: "I ported <app> from Electron to Wails in 1 hour: 150 MB → 12 MB."

## Internationalisation

| Gap | Work |
|---|---|
| UI strings | `kit.i18n` string table for every control (today only the datepicker and calendar take a locale) |
| RTL (Arabic, Hebrew) | CSS logical properties (`margin-inline-start`…), tests under `dir="rtl"` |
| CJK | font fallbacks; IME checks in inputs and the chatbox |
| Docs | English first; then README translations: Chinese, Japanese, Vietnamese |

## Distribution

| Channel | How |
|---|---|
| Packages | npm (packages ready, not published) · Go module (done) · crates.io for the Tauri host |
| Awesome lists | awesome-wails, awesome-tauri, awesome-electron, awesome-go |
| Agents | package `skills/` as a Claude Code plugin and a Codex `AGENTS.md`, so "port my app to dkit" works from any agent |

## Launch

- Show HN, r/golang, r/electronjs, r/rust, Wails Discord, Product Hunt.
- Asia: V2EX / 掘金 (Chinese), Zenn / Qiita (Japanese), Viblo (Vietnamese).
- A different demo per channel, not one post copied everywhere.

## Keep people

- **Skin gallery** with community submissions: a skin is the easiest PR, so it is the best
  contributor funnel.
- `good first issue` labels, semver, changelog (done).

## Risks

- The clone tool must say it is for your own apps or apps whose licence allows it. Otherwise the
  repo gets reported and loses trust just as it gains traction.
