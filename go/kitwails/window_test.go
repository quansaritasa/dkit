package kitwails

import (
	"context"
	"runtime"
	"slices"
	"strings"
	"sync/atomic"
	"testing"

	"github.com/quansaritasa/dkit/go/kit"
	"github.com/wailsapp/wails/v3/pkg/application"
)

func TestTitleMode(t *testing.T) {
	for _, tc := range []struct {
		app        bool
		goos, want string
	}{
		{false, "darwin", TitleNative}, {false, "windows", TitleNative},
		{true, "darwin", TitleMac}, {true, "windows", TitleFrameless}, {true, "linux", TitleFrameless},
	} {
		if got := titleMode(Options{AppTitleBar: tc.app}, tc.goos); got != tc.want {
			t.Errorf("titleMode(%v, %s) = %s, want %s", tc.app, tc.goos, got, tc.want)
		}
	}
}

func TestMacWindow(t *testing.T) {
	if got := macWindow(Options{}).TitleBar; got != (application.MacTitleBar{}) {
		t.Fatalf("default title bar = %+v, want the zero value (system default)", got)
	}
	if got := macWindow(Options{AppTitleBar: true}).TitleBar; got != application.MacTitleBarHidden {
		t.Fatalf("AppTitleBar title bar = %+v, want MacTitleBarHidden", got)
	}
}

func TestWindowRoutes(t *testing.T) {
	var host atomic.Pointer[pickerHost]
	r := kit.NewRouter()
	bindWindow(r, &host, Options{AppTitleBar: true})
	for _, n := range []string{"window/chrome", "window/minimise", "window/maximise", "window/close"} {
		if !slices.Contains(r.Names(), n) {
			t.Fatalf("%s not registered", n)
		}
	}
	got, err := r.CallJSON(context.Background(), "window/chrome", "{}")
	if err != nil || !strings.Contains(got, `"titleBar":"`+titleMode(Options{AppTitleBar: true}, goos())+`"`) {
		t.Fatalf("window/chrome before the window = %s, %v", got, err)
	}
	if _, err := r.CallJSON(context.Background(), "window/minimise", "{}"); err == nil {
		t.Fatal("window/minimise before the window: want an error")
	}
	bindWindow(r, &host, Options{}) // a second bind leaves the routes alone
}

func goos() string { return runtime.GOOS }
