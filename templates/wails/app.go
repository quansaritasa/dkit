// Package myapp is the starter app: copy this folder, rename the module, replace the routes.
package myapp

import (
	"context"
	"embed"
	"encoding/json"
	"io/fs"
	"strings"
	"sync"

	"github.com/quansaritasa/dkit/go/kit"
	"github.com/quansaritasa/dkit/web/color"
	"github.com/quansaritasa/dkit/web/inspector"
	"github.com/quansaritasa/dkit/web/md"
)

//go:embed web
var web embed.FS

// Item is the demo record.
type Item struct {
	Text   string `json:"text"`
	Status string `json:"status"` // any word; kit.statusClass colors done/running/blocked/failed/new
}

// New builds the app. Both cmd/web (browser) and desktop/ (Wails) call it.
func New() kit.App {
	files, _ := fs.Sub(web, "web")
	app := kit.App{
		Name: "myapp", Title: "My App", Web: files,
		Mount: map[string]fs.FS{"md": md.Files, "inspector": inspector.Files, "color": color.Files},
	}
	app.Defaults()

	var mu sync.Mutex
	items := []Item{{"Read the README", "done"}, {"Replace these routes", "new"}}

	app.Router.Handle("items", func(context.Context, json.RawMessage) (any, error) {
		mu.Lock()
		defer mu.Unlock()
		return append([]Item{}, items...), nil
	})
	kit.Bind(app.Router, "items/add", func(_ context.Context, in struct{ Text string }) (any, error) {
		text := strings.TrimSpace(in.Text)
		if text == "" {
			return nil, kit.Errorf("text is empty") // shown to the user as is
		}
		mu.Lock()
		items = append(items, Item{text, "new"})
		out := append([]Item{}, items...)
		mu.Unlock()
		app.Events.Emit("items:changed", len(out)) // page: kit.on("items:changed", n => ...)
		return out, nil
	})
	return app
}
