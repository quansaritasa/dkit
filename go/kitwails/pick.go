package kitwails

import (
	"context"
	"os"
	"path/filepath"
	"slices"
	"strings"
	"sync/atomic"

	"github.com/quansaritasa/dkit/go/kit"
	"github.com/wailsapp/wails/v3/pkg/application"
)

type pickerHost struct {
	app *application.App
	win *application.WebviewWindow
}

// bindPicker adds the "folderpicker/pick" route: the OS folder dialog. host is filled once the window exists.
// Skips registration if the caller already registered "folderpicker/pick".
// An empty path in the reply means the user cancelled.
func bindPicker(r *kit.Router, host *atomic.Pointer[pickerHost]) {
	if slices.Contains(r.Names(), "folderpicker/pick") {
		return
	}
	type arg struct {
		Path  string `json:"path"`
		Title string `json:"title"`
	}
	type reply struct {
		Path string `json:"path"`
	}
	kit.Bind(r, "folderpicker/pick", func(_ context.Context, a arg) (any, error) {
		h := host.Load()
		if h == nil {
			return nil, kit.Errorf("window not ready")
		}
		d := h.app.Dialog.OpenFile().CanChooseDirectories(true).CanChooseFiles(false).AttachToWindow(h.win)
		if a.Title != "" {
			d.SetTitle(a.Title)
		}
		dir := expandDir(a.Path)
		if dir != "" {
			if st, err := os.Stat(dir); err == nil && st.IsDir() {
				d.SetDirectory(dir)
			}
		}
		p, err := d.PromptForSingleSelection()
		if err != nil && !strings.Contains(strings.ToLower(err.Error()), "cancel") {
			return nil, err
		}
		return reply{Path: p}, nil
	})
}

// bindFilePicker adds the "filepicker/pick" route: the OS open-file dialog, one file. path, when it is a folder
// (or a file in one), is where the dialog starts. An empty path in the reply means the user cancelled.
// Skips registration if the caller already registered "filepicker/pick".
func bindFilePicker(r *kit.Router, host *atomic.Pointer[pickerHost]) {
	if slices.Contains(r.Names(), "filepicker/pick") {
		return
	}
	type arg struct {
		Path  string `json:"path"`
		Title string `json:"title"`
	}
	type reply struct {
		Path string `json:"path"`
	}
	kit.Bind(r, "filepicker/pick", func(_ context.Context, a arg) (any, error) {
		h := host.Load()
		if h == nil {
			return nil, kit.Errorf("window not ready")
		}
		d := h.app.Dialog.OpenFile().CanChooseFiles(true).CanChooseDirectories(false).AttachToWindow(h.win)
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

func expandDir(p string) string {
	p = strings.TrimSpace(p)
	if len(p) > 1 && strings.HasPrefix(p, `"`) && strings.HasSuffix(p, `"`) {
		p = p[1 : len(p)-1]
	}
	if p == "~" || strings.HasPrefix(p, "~/") || strings.HasPrefix(p, `~\`) {
		if home, err := os.UserHomeDir(); err == nil {
			p = filepath.Join(home, p[1:])
		}
	}
	return p
}
