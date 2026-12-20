//go:build darwin

package kitwails

/*
#cgo CFLAGS: -fobjc-arc
#cgo LDFLAGS: -framework Cocoa -framework WebKit
#include <stdlib.h>
#include "pdf_darwin.h"
*/
import "C"

import (
	"errors"
	"os"
	"path/filepath"
	"sync"
	"time"
	"unsafe"

	"github.com/wailsapp/wails/v3/pkg/application"
)

const pdfTimeout = 30 * time.Second

type pdfResult struct {
	data []byte
	err  error
}

var (
	pdfMu   sync.Mutex
	pdfNext uintptr
	pdfWait = map[uintptr]chan pdfResult{}
)

//export goPDFDone
func goPDFDone(id C.uintptr_t, data unsafe.Pointer, n C.int, errText *C.char) {
	r := pdfResult{}
	if errText != nil {
		r.err = errors.New(C.GoString(errText))
		C.free(unsafe.Pointer(errText))
	} else {
		r.data = C.GoBytes(data, n)
	}
	if data != nil {
		C.free(data)
	}
	pdfMu.Lock()
	ch := pdfWait[uintptr(id)]
	delete(pdfWait, uintptr(id))
	pdfMu.Unlock()
	if ch != nil {
		ch <- r // buffered: never blocks, even after a timeout
	}
}

func exportPDFMac(win *application.WebviewWindow, path string) error {
	ch := make(chan pdfResult, 1)
	pdfMu.Lock()
	pdfNext++
	id := pdfNext
	pdfWait[id] = ch
	pdfMu.Unlock()
	drop := func() { pdfMu.Lock(); delete(pdfWait, id); pdfMu.Unlock() }
	if C.dkExportPDF(win.NativeWindow(), C.uintptr_t(id)) != 0 {
		drop()
		return errors.New("pdf: no WKWebView found in the window")
	}
	select {
	case r := <-ch:
		if r.err != nil {
			return r.err
		}
		return writeAtomic(path, r.data)
	case <-time.After(pdfTimeout):
		drop()
		return errors.New("pdf: export timed out")
	}
}

// writeAtomic writes next to path, then renames over it.
func writeAtomic(path string, data []byte) error {
	f, err := os.CreateTemp(filepath.Dir(path), ".dkit-pdf-*")
	if err != nil {
		return err
	}
	tmp := f.Name()
	_, werr := f.Write(data)
	if cerr := f.Close(); werr == nil {
		werr = cerr
	}
	if werr != nil {
		os.Remove(tmp)
		return werr
	}
	if err := os.Rename(tmp, path); err != nil {
		os.Remove(tmp)
		return err
	}
	return nil
}
