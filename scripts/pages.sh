#!/bin/sh
# Builds the GitHub Pages site (the gallery, with the kit under kit/, plus app.html: the starter app on a wasm backend; needs Go) and, with "publish", force-pushes it to the
# gh-pages branch that Pages serves. Usage: sh scripts/pages.sh build [dir] | sh scripts/pages.sh publish
# The gallery assumes it is served at "/" with the kit at "/kit/"; Pages serves under /dkit/, so those paths go relative.
set -eu
root=$(cd "$(dirname "$0")/.." && pwd)

build() {
  out=$1
  rm -rf "$out" && mkdir -p "$out"
  cp -R "$root/templates/wails/web/." "$out/"
  cp -R "$root/web" "$out/kit"
  find "$out/kit" -type f \( -name '*.go' -o -name 'package.json' -o -name 'README.md' -o -name 'VERSION' \) -delete
  cp "$out/index.html" "$out/app.html" # the starter app page, kept: its routes run as wasm below
  cp "$out/gallery.html" "$out/index.html"
  sh "$root/packages/wasm-host/build.sh" "$out/kit/wasm" # the starter routes as wasm: kit.js picks it when no server exists
  perl -pi -e 's#(href|src)="/(kit/|gallery|app)#$1="./$2#g' "$out"/*.html
  perl -pi -e 's#^import (.*) from "/kit/#import $1 from "./kit/#' "$out"/*.js
  perl -pi -e 's#^import (.*) from "/kit/#import $1 from "../kit/#' "$out"/gallery/*.js
  perl -pi -e 's#^import (.*) from "/kit/#import $1 from "../../kit/#' "$out"/gallery/*/*.js
  perl -pi -e 's#href="/">Home#href="./">Home#' "$out/gallery.html" "$out/index.html"
  touch "$out/.nojekyll" # serve files as they are: no Jekyll pass over _-prefixed or other paths
}

case "${1:-}" in
  build) build "${2:-$root/_site}" ;;
  publish)
    remote=$(git -C "$root" remote get-url origin)
    sha=$(git -C "$root" rev-parse --short HEAD)
    tmp=$(mktemp -d)
    trap 'rm -rf "$tmp"' EXIT
    build "$tmp/site"
    cd "$tmp/site"
    git init -q -b gh-pages
    git add -A
    git -c commit.gpgsign=false commit -q -m "Pages: gallery from main@$sha"
    git push -q -f "$remote" gh-pages
    echo "published main@$sha to gh-pages"
    ;;
  *) echo "usage: sh scripts/pages.sh build [dir] | publish" >&2; exit 2 ;;
esac
