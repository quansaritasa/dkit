package md

import (
	"io/fs"
	"testing"
)

func TestPackFiles(t *testing.T) {
	for _, f := range []string{"md-editor.js", "md-editor.css", "base.css", "themes/modern.css", "marked.min.js", "highlight.min.js", "purify.min.js"} {
		if _, err := fs.Stat(Files, f); err != nil {
			t.Fatalf("%s: %v", f, err)
		}
	}
}
