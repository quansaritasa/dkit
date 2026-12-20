package kitwails

import (
	"context"
	"slices"
	"sync/atomic"

	"github.com/quansaritasa/dkit/go/kit"
	"github.com/wailsapp/wails/v3/pkg/application"
)

type pathsArg struct {
	Paths []string `json:"paths"`
}

type okReply struct {
	OK bool `json:"ok"`
}

// bindNative adds the native shims as kit routes: clipboard/files-read, clipboard/files-write,
// clipboard/image-write, fs/trash, page/export-pdf, page/print. A name the app registered itself is left alone.
// Routes needing the window answer "window not ready" until it exists.
func bindNative(r *kit.Router, host *atomic.Pointer[pickerHost]) {
	have := r.Names()
	win := func() (*application.WebviewWindow, error) {
		h := host.Load()
		if h == nil {
			return nil, kit.Errorf("window not ready")
		}
		return h.win, nil
	}
	reg := func(name string) bool { return !slices.Contains(have, name) }
	if reg("clipboard/files-read") {
		kit.Bind(r, "clipboard/files-read", func(context.Context, struct{}) (any, error) {
			p, err := ClipboardFiles()
			if p == nil {
				p = []string{}
			}
			return pathsArg{Paths: p}, err
		})
	}
	if reg("clipboard/files-write") {
		kit.Bind(r, "clipboard/files-write", func(_ context.Context, a pathsArg) (any, error) {
			return okReply{true}, SetClipboardFiles(a.Paths)
		})
	}
	if reg("clipboard/image-write") {
		kit.Bind(r, "clipboard/image-write", func(_ context.Context, a struct {
			PNG []byte `json:"png"`
		}) (any, error) {
			return okReply{true}, SetClipboardImage(a.PNG)
		})
	}
	if reg("fs/trash") {
		kit.Bind(r, "fs/trash", func(_ context.Context, a pathsArg) (any, error) {
			return okReply{true}, Trash(a.Paths)
		})
	}
	if reg("page/export-pdf") {
		kit.Bind(r, "page/export-pdf", func(_ context.Context, a struct {
			Path string `json:"path"`
		}) (any, error) {
			w, err := win()
			if err != nil {
				return nil, err
			}
			return okReply{true}, ExportPDF(w, a.Path)
		})
	}
	if reg("page/print") {
		kit.Bind(r, "page/print", func(context.Context, struct{}) (any, error) {
			w, err := win()
			if err != nil {
				return nil, err
			}
			return okReply{true}, Print(w)
		})
	}
}
