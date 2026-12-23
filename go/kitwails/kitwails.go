// Package kitwails runs a kit.App as a native desktop app with Wails v3:
// one window, the kit router bound as a single Wails service, kit events forwarded
// to the page, optional tray icon (Show / Quit, close-to-tray).
package kitwails

import (
	"context"
	"net/http"
	"reflect"
	"runtime"
	"sync/atomic"

	"github.com/quansaritasa/dkit/go/kit"
	"github.com/wailsapp/wails/v3/pkg/application"
	"github.com/wailsapp/wails/v3/pkg/events"
)

// Bridge is the only bound Wails service. kit.js calls it by the name in /kit/transport.js,
// computed from this type, so a fork or vendored copy under another module path still works.
type Bridge struct{ router *kit.Router }

// BridgeMethod is the Wails binding name of Bridge.Call ("<pkg path>.Bridge.Call").
func BridgeMethod() string {
	t := reflect.TypeFor[Bridge]()
	return t.PkgPath() + "." + t.Name() + ".Call"
}

// Call runs a kit route. args and the result are JSON text, so encoding stays encoding/json
// on every transport (dev server and desktop return identical shapes).
func (b *Bridge) Call(ctx context.Context, method, args string) (string, error) {
	return b.router.CallJSON(ctx, method, args)
}

// Options are desktop-only settings; everything else lives in kit.App.
type Options struct {
	Tray      bool   // tray icon with Show / Quit; closing the window hides it instead of quitting
	TrayIcon  []byte // PNG; empty = Wails default icon
	MinWidth  int    // default 720
	MinHeight int    // default 480
	DevTools  bool   // enable the webview inspector
	// BrowserArgs are extra WebView2 flags on Windows, e.g. "--remote-debugging-port=9222" for a perf trace.
	// Wails loads WebView2 itself, so WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS and the Edge policy never reach it. Other platforms ignore it.
	BrowserArgs []string
	// SingleInstanceID makes a second launch hand its arguments to the first and exit; "" allows many instances.
	SingleInstanceID string
	// OnSecondLaunch gets the second launch's arguments (os.Args, program first), e.g. a custom-scheme link.
	OnSecondLaunch func(args []string)
	// Apps lists sibling apps to switch between: buttons in the title bar on macOS, a "Switch app" menu on Windows
	// (two or more entries needed). Include the running app itself; on Windows it is found by SingleInstanceID.
	Apps []App
	// AppTitleBar lets the page draw the title bar. macOS hides the strip and keeps the traffic lights over the page's
	// top-left corner; Windows and Linux go frameless and the page draws min/max/close (routes window/*). The page
	// marks drag areas with CSS "--wails-draggable: drag"; window/chrome says which mode is on.
	AppTitleBar bool
	// OnReady runs after the window is created, before the event loop starts.
	OnReady func(app *application.App, win *application.WebviewWindow)
}

// Run blocks until the app quits.
func Run(a kit.App, o Options) error {
	a.Defaults()
	if o.MinWidth == 0 {
		o.MinWidth = 720
	}
	if o.MinHeight == 0 {
		o.MinHeight = 480
	}
	var quitting atomic.Bool
	var host atomic.Pointer[pickerHost]
	bindPicker(a.Router, &host)
	bindFilePicker(a.Router, &host)
	bindNative(a.Router, &host)
	bindWindow(a.Router, &host, o)
	var single *application.SingleInstanceOptions
	if o.SingleInstanceID != "" {
		single = &application.SingleInstanceOptions{UniqueID: o.SingleInstanceID, OnSecondInstanceLaunch: func(d application.SecondInstanceData) {
			if h := host.Load(); h != nil { // a tray app hides on close: surface it
				h.win.Show()
				h.win.Focus()
			}
			if o.OnSecondLaunch != nil {
				o.OnSecondLaunch(d.Args)
			}
		}}
	}
	app := application.New(application.Options{
		SingleInstance: single,
		Name:           a.Name,
		Description:    a.Title,
		Services:       []application.Service{application.NewService(&Bridge{router: a.Router})},
		Assets:         application.AssetOptions{Handler: openAssets(application.BundledAssetFileServer(kit.Assets(a, kit.Transport{Mode: "wails", Bridge: BridgeMethod()})))},
		Mac:            application.MacOptions{ApplicationShouldTerminateAfterLastWindowClosed: !o.Tray},
		Windows:        windowsOptions(o),
		ShouldQuit:     func() bool { quitting.Store(true); return true },
		OnShutdown:     func() { quitting.Store(true) },
	})
	self := selfIndex(o.Apps, o.SingleInstanceID)
	registerSelf(o.Apps, self)
	win := app.Window.NewWithOptions(application.WebviewWindowOptions{
		Title: a.Title, Width: a.Width, Height: a.Height, MinWidth: o.MinWidth, MinHeight: o.MinHeight,
		URL: "/", DevToolsEnabled: o.DevTools, Windows: application.WindowsWindow{Menu: switchMenu(o.Apps, self)},
		Mac: macWindow(o), Frameless: titleMode(o, runtime.GOOS) == TitleFrameless,
	})
	host.Store(&pickerHost{app: app, win: win})
	emitWindowState(app, win)
	cancel := a.Events.Subscribe(func(e kit.Event) {
		if quitting.Load() {
			return
		}
		app.Event.Emit(e.Name, e.Data)
	})
	defer cancel()
	if o.Tray {
		addTray(app, win, a.Title, o.TrayIcon, &quitting)
	}
	if o.OnReady != nil {
		o.OnReady(app, win)
	}
	if len(o.Apps) > 1 { // window calls must wait until the app runs
		app.Event.OnApplicationEvent(events.Common.ApplicationStarted, func(*application.ApplicationEvent) { addAppSwitch(win, o.Apps) })
	}
	return app.Run()
}

func addTray(app *application.App, win *application.WebviewWindow, title string, icon []byte, quitting *atomic.Bool) {
	tray := app.SystemTray.New()
	tray.SetTooltip(title)
	if len(icon) > 0 {
		tray.SetIcon(icon)
	}
	show := func() { win.Show(); win.Focus() }
	menu := application.NewMenu()
	menu.Add("Show " + title).OnClick(func(*application.Context) { show() })
	menu.AddSeparator()
	menu.Add("Quit").OnClick(func(*application.Context) { quitting.Store(true); app.Quit() })
	tray.SetMenu(menu)
	tray.OnClick(show)
	win.RegisterHook(events.Common.WindowClosing, func(e *application.WindowEvent) {
		if quitting.Load() {
			return
		}
		win.Hide()
		e.Cancel()
	})
}

// windowsOptions copies the Windows-only settings into the Wails options.
func windowsOptions(o Options) application.WindowsOptions {
	return application.WindowsOptions{AdditionalBrowserArgs: o.BrowserArgs}
}

// openAssets lets a sandboxed iframe (opaque origin) load module scripts from the page files, which are open to all.
func openAssets(h http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("X-Content-Type-Options", "nosniff")
		w.Header().Set("Referrer-Policy", "no-referrer")
		w.Header().Set("Access-Control-Allow-Origin", "*")
		h.ServeHTTP(w, r)
	})
}
