package kit

import (
	"cmp"
	"context"
	"os"
	"path/filepath"
	"runtime"
	"sort"
	"strings"
	"sync"
)

// DrivesPath is the virtual folder above every Windows drive root; ':' cannot be in a real folder name.
const DrivesPath = "::drives"

// FolderDir is one sub-folder in a listing; Git marks a folder that holds .git.
type FolderDir struct {
	Name string `json:"name"`
	Git  bool   `json:"git"`
}

// FolderListing is the reply of "folderpicker/ls": the folder, its parent ("" at the top), its sub-folders and the Windows drive roots.
type FolderListing struct {
	Path   string      `json:"path"`
	Parent string      `json:"parent"`
	Git    bool        `json:"git"`
	Dirs   []FolderDir `json:"dirs"`
	Drives []string    `json:"drives"`
}

// BindFolderPicker registers the routes kit.folderPicker needs: "folderpicker/ls" (sub-folders of a path) and "folderpicker/scan" (git repos under
// the home folder, or the fixed drives on Windows). A new scan cancels the one still running.
func BindFolderPicker(r *Router) {
	type pathArg struct {
		Path string `json:"path"`
	}
	type scanArg struct {
		Exclude []string `json:"exclude"` // repos to leave out, e.g. the ones already added
	}
	var mu sync.Mutex
	var cancelScan context.CancelFunc
	var scanGen uint64
	Bind(r, "folderpicker/ls", func(_ context.Context, a pathArg) (any, error) { return FolderList(a.Path) })
	Bind(r, "folderpicker/scan", func(ctx context.Context, a scanArg) (any, error) {
		ctx, cancel := context.WithTimeout(ctx, scanLimit)
		mu.Lock()
		if cancelScan != nil {
			cancelScan()
		}
		scanGen++
		gen := scanGen
		cancelScan = cancel
		mu.Unlock()
		defer func() {
			cancel()
			mu.Lock()
			if scanGen == gen {
				cancelScan = nil
			}
			mu.Unlock()
		}()
		repos, partial := FolderScan(ctx, folderScanRoots(), a.Exclude)
		return map[string]any{"repos": repos, "partial": partial}, nil
	})
}

// FolderList lists the visible sub-folders of path. "" means the home folder; "~" and quoted paths are accepted.
func FolderList(path string) (FolderListing, error) {
	roots := driveRoots()
	if path == DrivesPath && runtime.GOOS == "windows" {
		dirs := []FolderDir{}
		for _, r := range roots {
			dirs = append(dirs, FolderDir{Name: r}) // never stat offline network or optical drives
		}
		return FolderListing{Path: DrivesPath, Dirs: dirs, Drives: roots}, nil
	}
	p := folderResolve(cmp.Or(CleanPath(path), "~")) // empty means home
	if st, err := os.Stat(p); err != nil || !st.IsDir() {
		return FolderListing{}, Errorf("not a folder")
	}
	ents, err := os.ReadDir(p)
	if err != nil {
		return FolderListing{}, Errorf("cannot read folder: %w", err)
	}
	sort.SliceStable(ents, func(i, j int) bool { return strings.ToLower(ents[i].Name()) < strings.ToLower(ents[j].Name()) })
	dirs := []FolderDir{}
	for _, e := range ents {
		name := e.Name()
		if strings.HasPrefix(name, ".") {
			continue
		}
		full := filepath.Join(p, name)
		isDir := e.IsDir()
		if !isDir && e.Type()&os.ModeSymlink != 0 {
			if st, err := os.Stat(full); err == nil && st.IsDir() {
				isDir = true
			}
		}
		if isDir {
			dirs = append(dirs, FolderDir{Name: name, Git: exists(filepath.Join(full, ".git"))})
		}
	}
	parent := filepath.Dir(p)
	if parent == p {
		parent = ""
		if runtime.GOOS == "windows" {
			parent = DrivesPath
		}
	}
	return FolderListing{Path: p, Parent: parent, Git: exists(filepath.Join(p, ".git")), Dirs: dirs, Drives: roots}, nil
}

// CleanPath cleans a hand-typed or pasted path: surrounding quotes ("Copy as path") are dropped, a bare "E:"
// means the drive root on Windows and a leading "~" is the home folder. Empty stays empty. go/kitwails pickers
// read typed paths the same way.
func CleanPath(p string) string {
	p = strings.TrimSpace(p)
	if len(p) > 1 && strings.HasPrefix(p, `"`) && strings.HasSuffix(p, `"`) {
		p = p[1 : len(p)-1]
	}
	if runtime.GOOS == "windows" && len(p) == 2 && p[1] == ':' {
		return p + `\`
	}
	return expandHome(p)
}

func expandHome(p string) string {
	if p == "~" || strings.HasPrefix(p, "~/") || strings.HasPrefix(p, `~\`) {
		if home, err := os.UserHomeDir(); err == nil {
			p = filepath.Join(home, p[1:])
		}
	}
	return p
}

// folderResolve expands a leading "~" and returns a clean absolute path.
func folderResolve(p string) string {
	p = expandHome(p)
	if abs, err := filepath.Abs(p); err == nil {
		return abs
	}
	return filepath.Clean(p)
}

func exists(p string) bool { _, err := os.Stat(p); return err == nil }
