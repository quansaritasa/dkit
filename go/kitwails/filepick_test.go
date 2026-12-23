package kitwails

import (
	"os"
	"path/filepath"
	"slices"
	"sync/atomic"
	"testing"

	"github.com/quansaritasa/dkit/go/kit"
)

func TestStartDir(t *testing.T) {
	dir := t.TempDir()
	f := filepath.Join(dir, "a.md")
	if err := os.WriteFile(f, nil, 0o644); err != nil {
		t.Fatal(err)
	}
	cases := map[string]string{"": "", dir: dir, f: dir, filepath.Join(dir, "gone.md"): dir, filepath.Join(dir, "x", "y.md"): ""}
	for in, want := range cases {
		if got := startDir(in); got != want {
			t.Errorf("startDir(%q) = %q, want %q", in, got, want)
		}
	}
}

func TestFilePickerRoute(t *testing.T) {
	var host atomic.Pointer[pickerHost]
	r := kit.NewRouter()
	bindFilePicker(r, &host)
	if !slices.Contains(r.Names(), "filepicker/pick") {
		t.Fatal("filepicker/pick not registered")
	}
	bindFilePicker(r, &host) // a second bind must leave the first route alone, not panic on a duplicate
}
