#!/bin/sh
# Build the dkit iOS bench app: Go core -> xcframework, web assets -> bundle, xcodegen, xcodebuild.
# SDK=sim (default) or device. Device needs DEVELOPMENT_TEAM and BENCH_HOST (the Mac's LAN IP, where the collector listens).
set -e
cd "$(dirname "$0")"
export PATH="$PATH:$(go env GOPATH)/bin" DEVELOPMENT_TEAM="${DEVELOPMENT_TEAM:-}"
if [ "$SDK" = device ]; then
  TARGET=ios SDKNAME=iphoneos DEST='generic/platform=iOS' PROD=Release-iphoneos EXTRA="-allowProvisioningUpdates"
else
  TARGET=iossimulator SDKNAME=iphonesimulator DEST='generic/platform=iOS Simulator' PROD=Release-iphonesimulator EXTRA=""
fi
(cd go && gomobile bind -target $TARGET -trimpath -ldflags "-s -w -X bench/kitmobile/kitmobile.Host=${BENCH_HOST:-127.0.0.1}" -o ../build/Kitmobile.xcframework ./kitmobile)
rm -rf build/www && mkdir -p build/www/kit
cp web/* build/www/
cp -R ../../web/kit.css ../../web/kit.js ../../web/css ../../web/js build/www/kit/
xcodegen generate --quiet
xcodebuild -project BenchDkit.xcodeproj -scheme BenchDkit -sdk $SDKNAME -destination "$DEST" -configuration Release -derivedDataPath build/dd-$SDKNAME $EXTRA -quiet build
echo "build/dd-$SDKNAME/Build/Products/$PROD/BenchDkit.app"
