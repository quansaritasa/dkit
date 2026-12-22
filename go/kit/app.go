package kit

import (
	"encoding/json"
	"fmt"
	"io/fs"
	"maps"
	"strings"

	"github.com/quansaritasa/dkit/web"
)

// App describes one desktop app. Transports (kitwails.Run, kit.Serve) only need this.
type App struct {
	Name   string // short id, e.g. "dgo"
	Title  string // window / tab title
	Width  int    // default 1280
	Height int    // default 820
	Web    fs.FS  // app files: index.html at the root; may load /kit/kit.css and /kit/kit.js
	// Mount adds optional asset packs under /kit/<name>/, e.g. {"md": md.Files} -> /kit/md/md-editor.js.
	// Packs live in their own Go packages, so apps that skip them don't embed them.
	Mount  map[string]fs.FS
	// Kit replaces the embedded kit files under /kit/ (nil: the embedded copy). A dev server sets it to the
	// repo's web/ folder on disk so edits show on reload without a rebuild.
	Kit    fs.FS
	Router *Router
	Events *Hub
}

// Defaults fills empty fields.
func (a *App) Defaults() {
	if a.Title == "" {
		a.Title = a.Name
	}
	if a.Width == 0 {
		a.Width = 1280
	}
	if a.Height == 0 {
		a.Height = 820
	}
	if a.Router == nil {
		a.Router = NewRouter()
	}
	if a.Events == nil {
		a.Events = NewHub()
	}
}

// Transport is written to /kit/transport.js so kit.js knows how to reach Go.
type Transport struct {
	Mode   string // "http" (dev server) or "wails"
	Bridge string // Wails binding name of the call method, e.g. "<pkg path>.Bridge.Call"; empty for http
}

// Assets merges the kit web files (kit/), mounted packs (kit/<name>/) and the app files (everything else).
// For disk-backed app.Web, prefer os.OpenRoot(dir).FS() so symlinks cannot escape dir.
func Assets(a App, t Transport) fs.FS {
	mode, _ := json.Marshal(t.Mode)
	bridge, _ := json.Marshal(t.Bridge)
	js := "export const mode = " + string(mode) + ";\nexport const bridge = " + string(bridge) + ";\n"
	kitFiles := a.Kit
	if kitFiles == nil {
		kitFiles = web.Files
	}
	return overlay{app: a.Web, kit: kitFiles, mounts: maps.Clone(a.Mount), transport: js}
}

type overlay struct {
	app, kit  fs.FS
	mounts    map[string]fs.FS
	transport string
}

func (o overlay) Open(name string) (fs.File, error) {
	if !fs.ValidPath(name) {
		return nil, &fs.PathError{Op: "open", Path: name, Err: fs.ErrInvalid}
	}
	if name == "kit/transport.js" {
		return memFile("transport.js", o.transport), nil
	}
	if name == "kit" {
		return nil, &fs.PathError{Op: "open", Path: name, Err: fs.ErrNotExist}
	}
	if rest, ok := strings.CutPrefix(name, "kit/"); ok {
		pack, inner, _ := strings.Cut(rest, "/")
		if m, ok := o.mounts[pack]; ok {
			if inner == "" {
				return nil, &fs.PathError{Op: "open", Path: name, Err: fs.ErrNotExist}
			}
			return m.Open(inner)
		}
		return o.kit.Open(rest)
	}
	if o.app == nil {
		return nil, &fs.PathError{Op: "open", Path: name, Err: fmt.Errorf("no app files: %w", fs.ErrNotExist)}
	}
	return o.app.Open(name)
}
