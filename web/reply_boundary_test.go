package web

import (
	"io/fs"
	"regexp"
	"strings"
	"testing"
)

var importRe = regexp.MustCompile(`(?m)^\s*(?:(?:import|export)\b[^"\n]*\bfrom|import)\s*"([^"]+)"`)

// TestReplyPackIsSelfContained keeps web/reply movable to its own repo (see go/reply/README.md): its modules
// import only each other, deps.js alone reaches into ../js/, and no kit module reaches into it except kit.js.
func TestReplyPackIsSelfContained(t *testing.T) {
	js, _ := fs.Glob(Files, "reply/*.js")
	if len(js) == 0 {
		t.Fatal("no reply pack embedded")
	}
	for _, name := range js {
		b, _ := fs.ReadFile(Files, name)
		for _, m := range importRe.FindAllStringSubmatch(string(b), -1) {
			ok := strings.HasPrefix(m[1], "./") || name == "reply/deps.js" && strings.HasPrefix(m[1], "../js/")
			if !ok {
				t.Errorf("%s imports %s: only deps.js may reach outside web/reply", name, m[1])
			}
		}
	}
	fs.WalkDir(Files, "js", func(p string, d fs.DirEntry, _ error) error {
		if b, _ := fs.ReadFile(Files, p); !d.IsDir() && strings.Contains(string(b), "reply/") {
			t.Errorf("%s reaches into web/reply: only kit.js and kit.css may", p)
		}
		return nil
	})
}
