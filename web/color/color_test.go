package color

import (
	"io/fs"
	"testing"
)

func TestPackFiles(t *testing.T) {
	for _, f := range []string{"color-picker.js", "color-picker.css"} {
		if _, err := fs.Stat(Files, f); err != nil {
			t.Fatalf("%s: %v", f, err)
		}
	}
}
