package kitwails

import (
	"bytes"
	"errors"
	"fmt"
	"path/filepath"

	"github.com/wailsapp/wails/v3/pkg/application"
)

// ErrUnsupported is returned by the native shims on platforms without an implementation (linux).
var ErrUnsupported = errors.New("kitwails: not supported on this platform")

var pngSignature = []byte{0x89, 'P', 'N', 'G', '\r', '\n', 0x1a, '\n'}

// ops is the per-platform implementation. Input is already validated when these run.
type ops struct {
	readFiles  func() ([]string, error)
	writeFiles func(paths []string) error
	writeImage func(png []byte) error
	trash      func(paths []string) error
	exportPDF  func(win *application.WebviewWindow, path string) error
	print      func(win *application.WebviewWindow) error
}

// nativeOps is filled by native_<os>.go; tests swap it for fakes.
var nativeOps = platformOps()

// cleanPaths rejects an empty list, empty or relative entries, then cleans and de-duplicates (order kept).
func cleanPaths(paths []string) ([]string, error) {
	if len(paths) == 0 {
		return nil, errors.New("no paths")
	}
	seen := map[string]bool{}
	out := make([]string, 0, len(paths))
	for _, p := range paths {
		if p == "" {
			return nil, errors.New("empty path")
		}
		if !filepath.IsAbs(p) {
			return nil, fmt.Errorf("path is not absolute: %s", p)
		}
		c := filepath.Clean(p)
		if !seen[c] {
			seen[c] = true
			out = append(out, c)
		}
	}
	return out, nil
}

// checkPNG verifies the 8-byte PNG signature.
func checkPNG(b []byte) error {
	if len(b) == 0 {
		return errors.New("empty image")
	}
	if !bytes.HasPrefix(b, pngSignature) {
		return errors.New("not a PNG image")
	}
	return nil
}

// ClipboardFiles returns the file paths on the OS clipboard (empty when it holds none).
func ClipboardFiles() ([]string, error) { return nativeOps.readFiles() }

// SetClipboardFiles puts absolute file paths on the OS clipboard as files.
func SetClipboardFiles(paths []string) error {
	p, err := cleanPaths(paths)
	if err != nil {
		return err
	}
	return nativeOps.writeFiles(p)
}

// SetClipboardImage puts PNG bytes on the OS clipboard as an image.
func SetClipboardImage(png []byte) error {
	if err := checkPNG(png); err != nil {
		return err
	}
	return nativeOps.writeImage(png)
}

// Trash moves absolute paths to the Trash / Recycle Bin.
func Trash(paths []string) error {
	p, err := cleanPaths(paths)
	if err != nil {
		return err
	}
	return nativeOps.trash(p)
}

// ExportPDF writes the window's current page to a PDF file at path (absolute).
func ExportPDF(win *application.WebviewWindow, path string) error {
	if win == nil {
		return errors.New("window not ready")
	}
	p, err := cleanPaths([]string{path})
	if err != nil {
		return err
	}
	return nativeOps.exportPDF(win, p[0])
}

// Print opens the platform print dialog for the window's page.
func Print(win *application.WebviewWindow) error {
	if win == nil {
		return errors.New("window not ready")
	}
	return nativeOps.print(win)
}
