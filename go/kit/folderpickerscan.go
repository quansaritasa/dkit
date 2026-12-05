package kit

import (
	"context"
	"os"
	"path/filepath"
	"runtime"
	"slices"
	"strings"
	"time"
)

const (
	scanDepth = 4
	scanLimit = 10 * time.Second
)

var scanSkip = map[string]bool{"node_modules": true, "vendor": true, "library": true, "windows": true, "program files": true,
	"program files (x86)": true, "programdata": true, "appdata": true, "system volume information": true}

// FolderRepo is one git repo found by FolderScan.
type FolderRepo struct {
	Name string `json:"name"`
	Path string `json:"path"`
}

func repoKey(p string) string {
	p = folderResolve(p)
	if runtime.GOOS == "windows" {
		return strings.ToLower(p)
	}
	return p
}

// FolderScan walks roots level by level, so a cut-off keeps the shallow repos; partial reports one.
// Repos in exclude are left out, and overlapping roots never walk the same directory twice.
func FolderScan(ctx context.Context, roots, exclude []string) (repos []FolderRepo, partial bool) {
	repos = []FolderRepo{}
	seen, visited := map[string]bool{}, map[string]bool{}
	for _, r := range exclude {
		seen[repoKey(r)] = true
	}
	var level []string
	for _, r := range roots {
		if k := repoKey(r); !visited[k] {
			visited[k] = true
			level = append(level, r)
		}
	}
	for depth := 0; depth <= scanDepth && len(level) > 0 && !partial; depth++ {
		var next []string
		for _, dir := range level {
			if partial = ctx.Err() != nil; partial {
				break
			}
			ents, err := os.ReadDir(dir)
			if err != nil {
				continue // no permission, or the drive is not ready
			}
			if slices.ContainsFunc(ents, func(e os.DirEntry) bool { return e.Name() == ".git" && e.IsDir() }) {
				if k := repoKey(dir); !seen[k] {
					seen[k] = true
					repos = append(repos, FolderRepo{Name: filepath.Base(dir), Path: dir})
				}
				if depth > 0 {
					continue // a root that is itself a repo is still searched
				}
			}
			if depth == scanDepth {
				continue
			}
			for _, e := range ents {
				n := e.Name()
				if e.IsDir() && !strings.HasPrefix(n, ".") && !strings.HasPrefix(n, "$") && !scanSkip[strings.ToLower(n)] {
					sub := filepath.Join(dir, n)
					if k := repoKey(sub); !visited[k] {
						visited[k] = true
						next = append(next, sub)
					}
				}
			}
		}
		level = next
	}
	slices.SortFunc(repos, func(a, b FolderRepo) int { return strings.Compare(strings.ToLower(a.Name), strings.ToLower(b.Name)) })
	return repos, partial
}
