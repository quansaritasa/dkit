#!/bin/sh
# Builds the wasm backend for static hosting: build.sh <outdir> [appdir]
# appdir (default templates/wails) holds a Go module with ./cmd/wasm, whose main calls kit.ServeWasm.
# Writes host.js, wasm_exec.js and dkit.wasm to <outdir>. Uses TinyGo when it is on PATH and builds, else standard Go.
set -eu
here=$(cd "$(dirname "$0")" && pwd)
out=${1:?usage: build.sh <outdir> [appdir]}
app=${2:-$here/../../templates/wails}
mkdir -p "$out"
out=$(cd "$out" && pwd)
app=$(cd "$app" && pwd)

cc=""
if command -v tinygo >/dev/null 2>&1 &&
  (cd "$app" && GOOS=js GOARCH=wasm tinygo build -o "$out/dkit.wasm" -target wasm -no-debug ./cmd/wasm) 2>/dev/null; then
  cc="tinygo $(tinygo version | awk '{print $3}')"
  root=$(tinygo env TINYGOROOT)
  cp "$root/targets/wasm_exec.js" "$out/wasm_exec.js"
else
  (cd "$app" && GOOS=js GOARCH=wasm go build -trimpath -ldflags="-s -w" -o "$out/dkit.wasm" ./cmd/wasm)
  cc="go $(go env GOVERSION | sed 's/^go//')"
  lib="$(go env GOROOT)/lib/wasm/wasm_exec.js"
  [ -f "$lib" ] || lib="$(go env GOROOT)/misc/wasm/wasm_exec.js" # Go before 1.24
  cp "$lib" "$out/wasm_exec.js"
fi
cp "$here/host.js" "$out/host.js"

raw=$(wc -c < "$out/dkit.wasm" | tr -d ' ')
gz=$(gzip -9 -c "$out/dkit.wasm" | wc -c | tr -d ' ')
echo "wasm host: $cc, dkit.wasm $raw bytes raw, $gz bytes gzip -> $out"
