package md

import (
	"io/fs"
	"regexp"
	"testing"
)

func TestPackFiles(t *testing.T) {
	for _, f := range []string{"md-editor.js", "md-editor.css", "base.css", "themes/modern.css", "marked.min.js", "highlight.min.js", "purify.min.js"} {
		if _, err := fs.Stat(Files, f); err != nil {
			t.Fatalf("%s: %v", f, err)
		}
	}
}

// A stylesheet that upstream splits must bring its parts along, or the page gets a 404.
func TestCSSImportsShipped(t *testing.T) {
	re := regexp.MustCompile(`@import\s+"\./([^"]+)"`)
	sheets, err := fs.Glob(Files, "*.css")
	if err != nil {
		t.Fatal(err)
	}
	for _, f := range sheets {
		css, err := fs.ReadFile(Files, f)
		if err != nil {
			t.Fatal(err)
		}
		for _, m := range re.FindAllStringSubmatch(string(css), -1) {
			if _, err := fs.Stat(Files, m[1]); err != nil {
				t.Errorf("%s imports %s: %v", f, m[1], err)
			}
		}
	}
}
