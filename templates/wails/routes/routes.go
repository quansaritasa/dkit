// Package routes holds the starter app's Go routes. It imports no embeds, so the wasm build can use it.
package routes

import (
	"context"
	"encoding/json"
	"strings"
	"sync"

	"github.com/quansaritasa/dkit/go/kit"
)

// Item is the demo record.
type Item struct {
	Text   string `json:"text"`
	Status string `json:"status"` // any word; kit.statusClass colors done/running/blocked/failed/new
}

// Add registers the starter routes (items, items/add) and the items:changed event on app.
func Add(app *kit.App) {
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
}
