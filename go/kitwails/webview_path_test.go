package kitwails

import (
	"go/ast"
	"go/parser"
	"go/token"
	"os/exec"
	"path/filepath"
	"strings"
	"testing"
)

// structFields lists the field names of a struct type declared in a Go source file.
func structFields(t *testing.T, file, typ string) map[string]bool {
	f, err := parser.ParseFile(token.NewFileSet(), file, nil, 0)
	if err != nil {
		t.Fatal(err)
	}
	out := map[string]bool{}
	ast.Inspect(f, func(n ast.Node) bool {
		if ts, ok := n.(*ast.TypeSpec); ok && ts.Name.Name == typ {
			if st, ok := ts.Type.(*ast.StructType); ok {
				for _, fl := range st.Fields.List {
					for _, nm := range fl.Names {
						out[nm.Name] = true
					}
				}
			}
		}
		return true
	})
	return out
}

func TestWebviewFieldPath(t *testing.T) {
	b, err := exec.Command("go", "list", "-m", "-f", "{{.Dir}}", "github.com/wailsapp/wails/v3").Output()
	if err != nil {
		t.Skipf("wails module dir unavailable: %v", err)
	}
	dir := strings.TrimSpace(string(b))
	win := structFields(t, filepath.Join(dir, "pkg/application/webview_window.go"), "WebviewWindow")
	impl := structFields(t, filepath.Join(dir, "pkg/application/webview_window_windows.go"), "windowsWebviewWindow")
	edge := structFields(t, filepath.Join(dir, "internal/webview2/pkg/edge/chromium.go"), "Chromium")
	for i, set := range []map[string]bool{win, impl, edge} {
		if !set[webviewFieldPath[i]] {
			t.Errorf("Wails no longer has field %q (step %d); update pdf_windows.go", webviewFieldPath[i], i)
		}
	}
}
