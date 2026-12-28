// Package myapp is the starter app: copy this folder, rename the module, replace the routes.
package myapp

import (
	"embed"
	"io/fs"

	"example.com/myapp/routes"
	"github.com/quansaritasa/dkit/go/kit"
	"github.com/quansaritasa/dkit/web/color"
	"github.com/quansaritasa/dkit/web/inspector"
	"github.com/quansaritasa/dkit/web/md"
)

//go:embed web
var web embed.FS

// New builds the app. Both cmd/web (browser) and desktop/ (Wails) call it.
func New() kit.App {
	files, _ := fs.Sub(web, "web")
	app := kit.App{
		Name: "myapp", Title: "My App", Web: files,
		Mount: map[string]fs.FS{"md": md.Files, "inspector": inspector.Files, "color": color.Files},
	}
	app.Defaults()

	routes.Add(&app)
	return app
}
