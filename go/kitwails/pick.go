package kitwails

import (
	"context"
	"os"
	"path/filepath"
	"runtime"
	"strings"
	"sync/atomic"

	"github.com/quansaritasa/dkit/go/kit"
	"github.com/wailsapp/wails/v3/pkg/application"
)

// windowHost is the app and its window, shared by every native route once the window exists.
type windowHost struct {
	app *application.App
	win *application.WebviewWindow
}

// errNoWindow is what a route needing the window answers before it exists.
var errNoWindow = kit.Errorf("window not ready")

// loadHost is the host once the window exists, else errNoWindow.
func loadHost(host *atomic.Pointer[windowHost]) (*windowHost, error) {
	if h := host.Load(); h != nil {
		return h, nil
	}
	return nil, errNoWindow
}

// bindPicker adds the "folderpicker/pick" route: the OS folder dialog.
func bindPicker(r *kit.Router, host *atomic.Pointer[windowHost]) {
	bindOpenDialog(r, host, "folderpicker/pick", true)
}

// bindFilePicker adds the "filepicker/pick" route: the OS open-file dialog, one file.
func bindFilePicker(r *kit.Router, host *atomic.Pointer[windowHost]) {
	bindOpenDialog(r, host, "filepicker/pick", false)
}

// bindOpenDialog adds route name: the OS open dialog for one folder (dirs) or one file. path, when it is a folder
// (or a file in one), is where the dialog starts. An empty path in the reply means the user cancelled.
// Skips registration if the caller already registered name.
func bindOpenDialog(r *kit.Router, host *atomic.Pointer[windowHost], name string, dirs bool) {
	if r.Has(name) {
		return
	}
	type arg struct {
		Path  string `json:"path"`
		Title string `json:"title"`
	}
	type reply struct {
		Path string `json:"path"`
	}
	kit.Bind(r, name, func(_ context.Context, a arg) (any, error) {
		h, err := loadHost(host)
		if err != nil {
			return nil, err
		}
		d := h.app.Dialog.OpenFile().CanChooseDirectories(dirs).CanChooseFiles(!dirs).AttachToWindow(h.win)
		if a.Title != "" {
			d.SetTitle(a.Title)
		}
		if dir := startDir(a.Path); dir != "" {
			d.SetDirectory(dir)
		}
		p, err := d.PromptForSingleSelection()
		if err != nil && !strings.Contains(strings.ToLower(err.Error()), "cancel") {
			return nil, err
		}
		return reply{Path: p}, nil
	})
}

// startDir is the folder a dialog opens in for p: p itself when it is a folder, else its parent, else "".
func startDir(p string) string {
	p = expandDir(p)
	if p == "" {
		return ""
	}
	for _, d := range []string{p, filepath.Dir(p)} {
		if st, err := os.Stat(d); err == nil && st.IsDir() {
			return d
		}
	}
	return ""
}

// expandDir is kit.CleanPath; swap it in once go.mod requires a dkit release that exports it.
func expandDir(p string) string {
	p = strings.TrimSpace(p)
	if len(p) > 1 && strings.HasPrefix(p, `"`) && strings.HasSuffix(p, `"`) {
		p = p[1 : len(p)-1]
	}
	if runtime.GOOS == "windows" && len(p) == 2 && p[1] == ':' {
		return p + `\`
	}
	if p == "~" || strings.HasPrefix(p, "~/") || strings.HasPrefix(p, `~\`) {
		if home, err := os.UserHomeDir(); err == nil {
			p = filepath.Join(home, p[1:])
		}
	}
	return p
}
