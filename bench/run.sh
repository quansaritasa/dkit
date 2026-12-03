#!/bin/bash
# Measure all three apps (RUNS=5) and print the summary table. BUILD=1 rebuilds them first.
#   MODE=sim (default): booted simulator. Flutter is debug there: Flutter refuses release builds on simulators.
#   MODE=device: DEVICE=<devicectl id> DEVELOPMENT_TEAM=<team> BENCH_HOST=<Mac LAN IP>; all three are release builds.
set -e
cd "$(dirname "$0")"
RUNS=${RUNS:-5} MODE=${MODE:-sim}
export MODE RUNS
if [ "$MODE" = device ]; then
  SDK=device; DKIT=dkit-ios/build/dd-iphoneos/Build/Products/Release-iphoneos/BenchDkit.app
  SWIFTUI=swiftui/build/dd-iphoneos/Build/Products/Release-iphoneos/BenchSwiftUI.app
  FLUTTER=flutter/build/ios/iphoneos/Runner.app RN=rn/ios/build-device/Build/Products/Release-iphoneos/BenchRN.app
  FBUILD="flutter build ios --release --dart-define=BENCH_HOST=$BENCH_HOST"
  RNBUILD="-sdk iphoneos -destination generic/platform=iOS -derivedDataPath ios/build-device -allowProvisioningUpdates DEVELOPMENT_TEAM=$DEVELOPMENT_TEAM"
  echo "export const HOST = '$BENCH_HOST';" > rn/host.ts
else
  SDK=sim; DKIT=dkit-ios/build/dd-iphonesimulator/Build/Products/Release-iphonesimulator/BenchDkit.app
  SWIFTUI=swiftui/build/dd-iphonesimulator/Build/Products/Release-iphonesimulator/BenchSwiftUI.app
  FLUTTER=flutter/build/ios/iphonesimulator/Runner.app RN=rn/ios/build/Build/Products/Release-iphonesimulator/BenchRN.app
  FBUILD="flutter build ios --simulator --debug"
  RNBUILD="-sdk iphonesimulator -destination generic/platform=iOS\ Simulator -derivedDataPath ios/build"
  echo "export const HOST = '127.0.0.1';" > rn/host.ts
fi
if [ -n "$BUILD" ]; then
  SDK=$SDK dkit-ios/build.sh
  SDK=$SDK swiftui/build.sh
  (cd flutter && $FBUILD)
  (cd rn && eval xcodebuild -workspace ios/BenchRN.xcworkspace -scheme BenchRN -configuration Release $RNBUILD -quiet build)
fi
# Bundle KB as a device would ship it: x86_64 slices stripped (the simulator build is fat, a device build is arm64 only).
thin_kb() { t=$(mktemp -d); cp -R "$1" "$t/a"; find "$t/a" -type f | while read -r f; do
  lipo -archs "$f" 2>/dev/null | grep -q x86_64 && lipo -remove x86_64 "$f" -output "$f" 2>/dev/null || true; done
  du -sk "$t/a" | cut -f1; rm -rf "$t"; }
mkdir -p results/$MODE; rm -f results/$MODE/raw.jsonl
{ echo "dkit $(thin_kb $DKIT)"; echo "swiftui $(thin_kb $SWIFTUI)"; echo "flutter $(thin_kb $FLUTTER)"; echo "rn $(thin_kb $RN)"; } > results/$MODE/sizes.txt
./measure.sh dkit dev.dkit.bench.dkit $DKIT "$RUNS"
./measure.sh swiftui dev.dkit.bench.swiftui $SWIFTUI "$RUNS"
./measure.sh flutter dev.dkit.bench.benchFlutter $FLUTTER "$RUNS"
./measure.sh rn org.reactjs.native.example.BenchRN $RN "$RUNS"
node summarize.mjs $MODE | tee results/$MODE/summary.md
