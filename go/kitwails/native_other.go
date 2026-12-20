//go:build !darwin && !windows

package kitwails

import "github.com/wailsapp/wails/v3/pkg/application"

func platformOps() ops {
	return ops{
		readFiles:  func() ([]string, error) { return nil, ErrUnsupported },
		writeFiles: func([]string) error { return ErrUnsupported },
		writeImage: func([]byte) error { return ErrUnsupported },
		trash:      func([]string) error { return ErrUnsupported },
		exportPDF:  func(*application.WebviewWindow, string) error { return ErrUnsupported },
		print:      func(*application.WebviewWindow) error { return ErrUnsupported },
	}
}
