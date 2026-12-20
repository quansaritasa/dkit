//go:build darwin

package kitwails

import (
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func TestTrashDarwin(t *testing.T) {
	d := t.TempDir()
	f := filepath.Join(d, "dkit-trash-test.txt")
	if err := os.WriteFile(f, []byte("x"), 0o600); err != nil {
		t.Fatal(err)
	}
	missing := filepath.Join(d, "missing.txt")
	err := trashPaths([]string{missing, f})
	if err != nil && strings.Contains(err.Error(), f) && strings.Contains(err.Error(), "permission") {
		t.Skipf("sandbox: %v", err)
	}
	if err == nil || !strings.Contains(err.Error(), missing) || strings.Contains(err.Error(), "dkit-trash-test") {
		t.Fatalf("want an error naming only the missing path, got %v", err)
	}
	if _, e := os.Stat(f); !os.IsNotExist(e) {
		t.Fatalf("file still there: %v", e)
	}
	if st, e := os.Stat(d); e != nil || !st.IsDir() {
		t.Fatal("dir gone")
	}
}
