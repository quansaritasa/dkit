#!/bin/sh
# Build the native SwiftUI bench app. SDK=sim (default) or device (needs DEVELOPMENT_TEAM; BENCH_HOST is baked in via -D).
set -e
cd "$(dirname "$0")"
export DEVELOPMENT_TEAM="${DEVELOPMENT_TEAM:-}" BENCH_HOST="${BENCH_HOST:-127.0.0.1}"
if [ "$SDK" = device ]; then SDKNAME=iphoneos DEST='generic/platform=iOS' PROD=Release-iphoneos EXTRA="-allowProvisioningUpdates"
else SDKNAME=iphonesimulator DEST='generic/platform=iOS Simulator' PROD=Release-iphonesimulator EXTRA=""; fi
echo "let benchHost = \"$BENCH_HOST\"" > App/Host.swift
xcodegen generate --quiet
xcodebuild -project BenchSwiftUI.xcodeproj -scheme BenchSwiftUI -sdk $SDKNAME -destination "$DEST" -configuration Release -derivedDataPath build/dd-$SDKNAME $EXTRA -quiet build
echo "build/dd-$SDKNAME/Build/Products/$PROD/BenchSwiftUI.app"
