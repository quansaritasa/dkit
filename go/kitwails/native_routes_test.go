package kitwails

import (
	"context"
	"encoding/base64"
	"encoding/json"
	"path/filepath"
	"strings"
	"sync/atomic"
	"testing"

	"github.com/quansaritasa/dkit/go/kit"
	"github.com/wailsapp/wails/v3/pkg/application"
)

type calls struct{ log []string }

func fakeOps(c *calls) ops {
	return ops{
		readFiles:  func() ([]string, error) { c.log = append(c.log, "read"); return []string{"/a"}, nil },
		writeFiles: func(p []string) error { c.log = append(c.log, "write:"+strings.Join(p, ",")); return nil },
		writeImage: func(b []byte) error { c.log = append(c.log, "image:"+string(b[8:])); return nil },
		trash:      func(p []string) error { c.log = append(c.log, "trash:"+strings.Join(p, ",")); return nil },
		exportPDF:  func(_ *application.WebviewWindow, p string) error { c.log = append(c.log, "pdf:"+p); return nil },
		print:      func(*application.WebviewWindow) error { c.log = append(c.log, "print"); return nil },
	}
}

func nativeFixture(t *testing.T, ready bool) (*kit.Router, *calls) {
	c := &calls{}
	old := nativeOps
	nativeOps = fakeOps(c)
	t.Cleanup(func() { nativeOps = old })
	var host atomic.Pointer[pickerHost]
	if ready {
		host.Store(&pickerHost{win: &application.WebviewWindow{}})
	}
	r := kit.NewRouter()
	bindNative(r, &host)
	return r, c
}

func call(r *kit.Router, name, args string) (string, error) {
	return r.CallJSON(context.Background(), name, args)
}

func TestNativeRouting(t *testing.T) {
	r, c := nativeFixture(t, true)
	a, b := filepath.Join(t.TempDir(), "a"), filepath.Join(t.TempDir(), "b")
	pa, _ := json.Marshal(map[string]any{"paths": []string{a, b, a}})
	png := base64.StdEncoding.EncodeToString(append(append([]byte{}, pngSignature...), "xyz"...))
	for name, args := range map[string]string{
		"clipboard/files-write": string(pa), "fs/trash": string(pa),
		"clipboard/image-write": `{"png":"` + png + `"}`,
		"page/export-pdf":       `{"path":"` + filepath.ToSlash(a) + `.pdf"}`, "page/print": `{}`,
	} {
		if _, err := call(r, name, args); err != nil {
			t.Errorf("%s: %v", name, err)
		}
	}
	out, err := call(r, "clipboard/files-read", `{}`)
	if err != nil || !strings.Contains(out, `"/a"`) {
		t.Fatalf("read: %q %v", out, err)
	}
	got := strings.Join(c.log, "|")
	for _, want := range []string{"write:" + a + "," + b + "|", "image:xyz", "trash:" + a + "," + b, "pdf:" + a + ".pdf", "print", "read"} {
		if !strings.Contains(got, want) {
			t.Errorf("missing %q in %q", want, got)
		}
	}
}

func TestNativeValidationAndWindow(t *testing.T) {
	r, c := nativeFixture(t, true)
	for name, args := range map[string]string{
		"clipboard/files-write": `{"paths":[]}`, "fs/trash": `{"paths":["rel/x"]}`,
		"clipboard/image-write": `{"png":"` + base64.StdEncoding.EncodeToString([]byte("nope")) + `"}`,
		"page/export-pdf":       `{"path":""}`,
	} {
		if _, err := call(r, name, args); err == nil {
			t.Errorf("%s: want validation error", name)
		}
	}
	if len(c.log) != 0 {
		t.Errorf("ops ran despite invalid input: %v", c.log)
	}
	r2, _ := nativeFixture(t, false)
	for _, name := range []string{"page/print", "page/export-pdf"} {
		if _, err := call(r2, name, `{"path":"/x.pdf"}`); err == nil || !strings.Contains(err.Error(), "window not ready") {
			t.Errorf("%s: %v", name, err)
		}
	}
}

func TestNativeSkipsRegistered(t *testing.T) {
	r := kit.NewRouter()
	kit.Bind(r, "fs/trash", func(context.Context, struct{}) (any, error) { return "mine", nil })
	var host atomic.Pointer[pickerHost]
	bindNative(r, &host)
	if out, err := call(r, "fs/trash", `{}`); err != nil || !strings.Contains(out, "mine") {
		t.Fatalf("app route replaced: %q %v", out, err)
	}
	if !strings.Contains(strings.Join(r.Names(), ","), "page/print") {
		t.Fatal("other routes not bound")
	}
}
