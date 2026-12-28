//go:build js && wasm

// Browser-only backend: the same routes as cmd/web, running as wasm inside the page (static hosting, no server).
// Built by packages/wasm-host/build.sh. It does not import the root package, so no web files are embedded.
package main

import (
	"example.com/myapp/routes"
	"github.com/quansaritasa/dkit/go/kit"
)

func main() {
	app := kit.App{Name: "myapp"}
	app.Defaults()
	routes.Add(&app)
	kit.ServeWasm(app)
}
