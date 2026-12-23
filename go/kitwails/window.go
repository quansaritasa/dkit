package kitwails

import (
	"context"
	"runtime"
	"sync/atomic"

	"github.com/quansaritasa/dkit/go/kit"
	"github.com/wailsapp/wails/v3/pkg/application"
	"github.com/wailsapp/wails/v3/pkg/events"
)

// Title bar modes the "window/chrome" route reports.
const (
	TitleNative    = "native"    // the OS draws the title bar
	TitleMac       = "mac"       // macOS strip hidden: the page sits under the traffic lights (about 78x28px, top left)
	TitleFrameless = "frameless" // Windows/Linux, no frame: the page draws min/max/close and calls window/*
)

// titleMode is the title bar the window gets for o on goos.
func titleMode(o Options, goos string) string {
	switch {
	case !o.AppTitleBar:
		return TitleNative
	case goos == "darwin":
		return TitleMac
	default:
		return TitleFrameless
	}
}

// macWindow is the macOS window look: the default title bar, or a hidden strip in TitleMac mode.
func macWindow(o Options) application.MacWindow {
	if titleMode(o, "darwin") == TitleMac {
		return application.MacWindow{TitleBar: application.MacTitleBarHidden}
	}
	return application.MacWindow{}
}

type windowState struct {
	TitleBar  string `json:"titleBar"`
	Maximised bool   `json:"maximised"`
}

// bindWindow adds the routes a page-drawn title bar needs: window/chrome ({titleBar, maximised}), window/minimise,
// window/maximise (toggles) and window/close. A name the app registered itself is left alone.
func bindWindow(r *kit.Router, host *atomic.Pointer[pickerHost], o Options) {
	mode := titleMode(o, runtime.GOOS)
	have := map[string]bool{}
	for _, n := range r.Names() {
		have[n] = true
	}
	act := func(name string, fn func(*application.WebviewWindow)) {
		if have[name] {
			return
		}
		kit.Bind(r, name, func(context.Context, struct{}) (any, error) {
			h := host.Load()
			if h == nil {
				if name == "window/chrome" {
					return windowState{TitleBar: mode}, nil
				}
				return nil, kit.Errorf("window not ready")
			}
			fn(h.win)
			return windowState{TitleBar: mode, Maximised: h.win.IsMaximised()}, nil
		})
	}
	act("window/chrome", func(*application.WebviewWindow) {})
	act("window/minimise", func(w *application.WebviewWindow) { w.Minimise() })
	act("window/maximise", func(w *application.WebviewWindow) { w.ToggleMaximise() })
	act("window/close", func(w *application.WebviewWindow) { w.Close() })
}

// emitWindowState sends "window-state" ({maximised}) when the window maximises or restores, so a drawn max button
// keeps its glyph after a double-click on the drag area or an OS snap.
func emitWindowState(app *application.App, win *application.WebviewWindow) {
	send := func(*application.WindowEvent) { app.Event.Emit("window-state", map[string]bool{"maximised": win.IsMaximised()}) }
	for _, e := range []events.WindowEventType{events.Common.WindowMaximise, events.Common.WindowUnMaximise, events.Common.WindowRestore} {
		win.OnWindowEvent(e, send)
	}
}
