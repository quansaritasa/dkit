// Browser dev server: go run ./cmd/web, open the printed URL. Same routes as the desktop build.
// It serves web files from disk when their source folders exist (-live, on by default), so a page reload
// picks up every HTML/CSS/JS edit without a rebuild; only Go changes need a restart.
package main

import (
	"context"
	"flag"
	"fmt"
	"io/fs"
	"os"
	"os/signal"
	"path"
	"path/filepath"
	"runtime"
	"strings"
	"testing/fstest"
	"time"

	myapp "example.com/myapp"
	"github.com/quansaritasa/dkit/go/kit"
)

func main() {
	addr := flag.String("addr", "127.0.0.1:8765", "listen address")
	live := flag.Bool("live", true, "serve web files from the source folders on disk, when they exist")
	flag.Parse()
	ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt)
	defer stop()
	app := myapp.New()
	if *live {
		useDisk(&app)
	}
	if err := kit.Serve(ctx, app, *addr, "", os.Stdout); err != nil {
		fmt.Fprintln(os.Stderr, err)
		os.Exit(1)
	}
}

// useDisk points the app at the source folders this file was built from: <app>/web, and, inside the dkit repo,
// <repo>/web for /kit/ plus its md, inspector and color packs. A folder that is missing keeps its embedded copy.
// It also serves /dev-stamp.txt, which web/dev-reload.js polls to swap changed CSS and reload on other changes.
func useDisk(app *kit.App) {
	_, self, _, ok := runtime.Caller(0)
	if !ok {
		return
	}
	appDir := filepath.Join(filepath.Dir(self), "..", "..")
	roots := map[string]fs.FS{}
	if d, ok := dir(filepath.Join(appDir, "web")); ok {
		app.Web, roots[""] = d, d
	}
	kitDir := filepath.Join(appDir, "..", "..", "web")
	if _, err := os.Stat(filepath.Join(kitDir, "kit.css")); err == nil {
		app.Kit, _ = dir(kitDir)
		roots["kit/"] = app.Kit // its md, inspector and color folders are the mounted packs, at the same paths
		for name := range app.Mount {
			if d, ok := dir(filepath.Join(kitDir, name)); ok {
				app.Mount[name] = d
			}
		}
	}
	if len(roots) > 0 && app.Web != nil {
		app.Web = stampFS{app.Web, roots}
	}
}

func dir(path string) (fs.FS, bool) {
	r, err := os.OpenRoot(path) // a root, so symlinks cannot escape the folder
	if err != nil {
		return nil, false
	}
	return r.FS(), true
}

// stampFS adds dev-stamp.txt to the app files: one "/<url path> <mtime ns>" line per CSS, JS and HTML file.
type stampFS struct {
	fs.FS
	roots map[string]fs.FS // URL prefix -> folder
}

func (s stampFS) Open(name string) (fs.File, error) {
	if name != "dev-stamp.txt" {
		return s.FS.Open(name)
	}
	var b strings.Builder
	for prefix, root := range s.roots {
		fs.WalkDir(root, ".", func(p string, d fs.DirEntry, err error) error {
			if ext := path.Ext(p); err != nil || d.IsDir() || ext != ".css" && ext != ".js" && ext != ".html" {
				return nil
			}
			if info, err := d.Info(); err == nil {
				fmt.Fprintf(&b, "/%s%s %d\n", prefix, p, info.ModTime().UnixNano())
			}
			return nil
		})
	}
	return fstest.MapFS{name: {Data: []byte(b.String()), ModTime: time.Now()}}.Open(name)
}
