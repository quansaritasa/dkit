package inspector

import (
	"io/fs"
	"testing"
)

func TestPackFiles(t *testing.T) {
	for _, f := range []string{"ui-inspector.js", "LICENSE"} {
		if _, err := fs.Stat(Files, f); err != nil {
			t.Fatalf("%s: %v", f, err)
		}
	}
}
