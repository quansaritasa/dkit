package kitwails

import (
	"context"
	"os"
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
// An empty path in the reply means the user cancelled.
func bindPicker(r *kit.Router, host *atomic.Pointer[pickerHost]) {
	type arg struct {
		Path  string `json:"path"`
		Title string `json:"title"`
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
		if st, err := os.Stat(a.Path); err == nil && st.IsDir() {
			d.SetDirectory(a.Path)
		}
		p, err := d.PromptForSingleSelection()
		if err != nil && !strings.Contains(strings.ToLower(err.Error()), "cancel") {
			return nil, err
		}
		return arg{Path: p}, nil
	})
}
