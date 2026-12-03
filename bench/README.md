# bench

Same screen in four stacks, run on the iOS Simulator (iPhone 17 Pro, Release builds except Flutter, see caveats).

| App | Stack | UI | Compute |
|---|---|---|---|
| `dkit-ios/` | dkit page in `WKWebView`, Go core via `gomobile bind` | `kit.vtable` | Go (`kit.Router`, `kit.call("sieve")`) |
| `swiftui/` | Native SwiftUI | `ScrollView` + `LazyVStack` | Swift (`[UInt8]` sieve) |
| `flutter/` | Flutter 3.50, Impeller | `ListView.builder` | Dart |
| `rn/` | React Native 0.88, new architecture, Hermes | `FlatList` | JS on Hermes |

## Screen and schedule

Identical in all four. 10,000 rows, each 56 pt tall: colored avatar, title, `owner-N` subtitle, value and a value meter. Above the list, a 48-bar live chart, static until the scroll starts. Then:

1. First frame painted → `POST /ready`.
2. +1 s: sieve of primes to 5,000,000 (count must be 348,513). Timed in the app: round trip for dkit, in-process for the others.
3. +0.5 s: scroll the whole list over 3 s, one jump per frame, and redraw all 48 chart bars every frame. Frame deltas are recorded.
4. `POST /result` with compute ms and frame stats (n, avg, p95, p99, dropped = frames over 25 ms).

`collector/` is a tiny Go server on `127.0.0.1:8099`. It stamps every ping with the host clock, so cold start is `ready − launch` on one clock. `measure.sh` launches the app, waits for `/result`, samples memory with `ps`, kills the app.

## Results on the simulator (median of 5, 2026-12-03, heavier screen: rich rows + live chart)

| App | Cold start ms | Sieve 5M ms | Frame avg ms | Frame p99 ms | Dropped | Mem MB | Bundle MB |
|---|---|---|---|---|---|---|---|
| dkit | 787 | **16.0** | 16.7 | 21.0 | 1 | 702 | 7.0 |
| swiftui | 372 | 14.5 | 19.0 | 43.8 | 19 | **242** | **0.2** |
| flutter (debug) | 690 | 22.1 | 16.9 | 24.7 | 1 | 391 | 97.1 |
| rn | **335** | 145.0 | 16.7 | 18.1 | 0 | 248 | 20.8 |

## Results on a device (iPhone 17 Pro Max, all Release/AOT, median of 5, 2026-12-03)

**Old workload:** plain 3-text rows, no chart. Rerun on the phone with the heavier screen is pending.

| App | Cold start ms | Sieve 5M ms | Frame avg ms | Frame p99 ms | Dropped | Bundle MB |
|---|---|---|---|---|---|---|
| dkit | 449 | **23.0** | 16.6 | 17.0 | 0 | **7.5** |
| flutter | **346** | 33.0 | 8.4 | 8.8 | 0 | 14.1 |
| rn | 362 | 186.9 | 16.7 | 19.5 | 1 | 20.8 |

Device caveats:
- **SwiftUI is not measured on the device.** A free developer profile allows 3 installed apps and one slot is taken, so it ran in turn with the others, and the link dropped before its run. Simulator row above only.
- **Frame avg is not comparable.** Flutter drives the 120 Hz ProMotion display (8.4 ms). WKWebView `requestAnimationFrame` and RN stay at 60 Hz (16.6 ms).
- **Cold start includes the `devicectl` launch round trip**, the same for every app. Use it to rank, not as an absolute.
- **No memory number.** `ps` cannot see a phone. Needs an in-app footprint probe or Instruments.
- **Compute is slower than the simulator** for all three (Mac CPU is faster than the phone). Ratios hold: Go ~8x faster than Hermes.
- Run it: `BUILD=1 MODE=device DEVICE=<id> DEVELOPMENT_TEAM=<team> BENCH_HOST=<Mac LAN IP> ./run.sh`. Accept the Local Network prompt once per app. Raw data: `results/device/`.

## Read this before trusting a number

- **Simulator, not a phone.** The simulator runs on the Mac's CPU and GPU. Redo on a device before deciding anything.
- **Flutter ran in debug (JIT).** Flutter refuses release and profile builds on the simulator, so its cold start, compute, p99 and bundle size are all pessimistic. Do not read them as AOT numbers.
- **dkit memory is inflated.** It is the app plus the simulator's WebKit helper processes (host-side RSS). On a device the WebContent process is smaller.
- **Frame time is vsync-bound.** Every app averages ~16.7 ms (60 Hz), so this scroll test is too light to separate the stacks. Only dropped frames and p99 say anything, and RN's come from the JS thread (`requestAnimationFrame`), not the UI thread, so they are not comparable with the other two.
- **Memory on a device is not measured yet.** `ps` cannot see a phone. Plan: `xctrace record --template "Activity Monitor" --device <id> --all-processes`, export `activity-monitor-process-live`, and sum `memory-physical-footprint` of the processes whose responsible process is the app. The table has that column, but the parser is not written or tested on device data.

- **SwiftUI scroll is the weak spot of this harness.** The test jumps with `ScrollViewProxy.scrollTo` every frame. SwiftUI `List` was far worse (avg 33.7 ms, p99 67.6, 76 dropped), `LazyVStack` is the number shown. A UIKit-backed list or real finger scroll would likely do better, so do not read the p99 as SwiftUI's ceiling.

- **Bundle MB is arm64 only.** `run.sh` strips the x86_64 slices from the simulator build, so it matches what a device ships. Before this the table showed the fat simulator size (dkit 15.1 MB). Flutter is still a debug build.

## What it does show

| Finding | Evidence |
|---|---|
| **Go core is ~9x faster than Hermes** on a tight loop | 16.0 ms vs 142.3 ms |
| **dkit ships a small bundle** | 7.0 MB arm64: app binary with the Go core linked in, plus a 0.26 MB page and kit. Native SwiftUI is 0.2 MB |
| **RN starts fastest** | 359 ms, no engine or webview spin-up |
| **dkit's bridge costs little here** | one `kit.call` round trip is inside the 16 ms |

## Run

Needs Xcode, Go, `gomobile` (`go install golang.org/x/mobile/cmd/gomobile@latest && gomobile init`), `xcodegen`, Flutter, Node, CocoaPods, and a booted simulator.

```sh
BUILD=1 RUNS=5 ./run.sh     # build all three, measure, print the table
./run.sh                    # measure the existing builds
```
