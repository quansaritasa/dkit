package kit

import (
	"context"
	"os"
	"path/filepath"
	"testing"
)

func TestFolderListAndScan(t *testing.T) {
	root := t.TempDir()
	for _, d := range []string{"a/.git", "b/c/.git", "b/plain", "node_modules/x/.git", ".hidden"} {
		if err := os.MkdirAll(filepath.Join(root, d), 0o755); err != nil {
			t.Fatal(err)
		}
	}
	l, err := FolderList(root)
	if err != nil || len(l.Dirs) != 3 || l.Dirs[0] != (FolderDir{"a", true}) || l.Dirs[1] != (FolderDir{"b", false}) {
		t.Fatalf("list %+v %v", l, err)
	}
	if _, err := FolderList(filepath.Join(root, "nope")); err == nil {
		t.Fatal("missing folder must fail")
	}
	repos, partial := FolderScan(context.Background(), []string{root}, []string{filepath.Join(root, "a")})
	if partial || len(repos) != 1 || repos[0].Name != "c" {
		t.Fatalf("scan %+v partial=%v (a excluded, node_modules skipped)", repos, partial)
	}
}

func TestCleanPath(t *testing.T) {
	home, _ := os.UserHomeDir()
	for in, want := range map[string]string{
		"":              "",
		`  "/tmp/a b" `: "/tmp/a b",
		"~":             home,
		"~/x":           filepath.Join(home, "x"),
		"/plain":        "/plain",
	} {
		if got := CleanPath(in); got != want {
			t.Errorf("CleanPath(%q) = %q, want %q", in, got, want)
		}
	}
}
