package web

import (
	"io/fs"
	"testing"
)

func TestEmbeddedFiles(t *testing.T) {
	for _, name := range []string{"kit.css", "kit.js", "css/tokens.css", "js/base/dom.js", "qr/qrcode.js", "spec/controls/tabs.kit.json"} {
		b, err := fs.ReadFile(Files, name)
		if err != nil || len(b) == 0 {
			t.Fatalf("expected embedded file %s: err=%v len=%d", name, err, len(b))
		}
	}
	for _, forbidden := range []string{"web.go", "package.json", "md/md-editor.js"} {
		if _, err := fs.Stat(Files, forbidden); err == nil {
			t.Fatalf("must not embed %s", forbidden)
		}
	}
}
