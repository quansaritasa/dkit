//go:build windows

package kitwails

import (
	"errors"
	"fmt"
	"time"
	"unsafe"

	"github.com/wailsapp/wails/v3/pkg/application"
	"golang.org/x/sys/windows"
)

const (
	cfDIB   = 8
	cfHDrop = 15
)

var (
	user32          = windows.NewLazySystemDLL("user32.dll")
	pOpenClipboard  = user32.NewProc("OpenClipboard")
	pCloseClipboard = user32.NewProc("CloseClipboard")
	pEmptyClipboard = user32.NewProc("EmptyClipboard")
	pGetClipData    = user32.NewProc("GetClipboardData")
	pSetClipData    = user32.NewProc("SetClipboardData")
	pRegisterFormat = user32.NewProc("RegisterClipboardFormatW")

	kernel32     = windows.NewLazySystemDLL("kernel32.dll")
	pGlobalAlloc = kernel32.NewProc("GlobalAlloc")
	pGlobalLock  = kernel32.NewProc("GlobalLock")
	pGlobalUnlk  = kernel32.NewProc("GlobalUnlock")
	pGlobalFree  = kernel32.NewProc("GlobalFree")
	pGlobalSize  = kernel32.NewProc("GlobalSize")
)

const gmemMoveable = 0x2

func platformOps() ops {
	return ops{
		readFiles:  readClipboardFiles,
		writeFiles: func(p []string) error { return setClipboard(map[uint32][]byte{cfHDrop: encodeHDrop(p)}) },
		writeImage: writeClipboardImage,
		trash:      recycle,
		exportPDF:  exportPDFWin,
		print:      func(w *application.WebviewWindow) error { return w.Print() },
	}
}

// withClipboard opens the clipboard (5 tries, 20 ms apart), runs fn and always closes it.
func withClipboard(fn func() error) error {
	var opened bool
	for i := 0; i < 5; i++ {
		if r, _, _ := pOpenClipboard.Call(0); r != 0 {
			opened = true
			break
		}
		time.Sleep(20 * time.Millisecond)
	}
	if !opened {
		return errors.New("clipboard: cannot open (in use by another app)")
	}
	defer pCloseClipboard.Call()
	return fn()
}

func readClipboardFiles() (out []string, err error) {
	err = withClipboard(func() error {
		h, _, _ := pGetClipData.Call(cfHDrop)
		if h == 0 {
			return nil
		}
		p, _, _ := pGlobalLock.Call(h)
		if p == 0 {
			return errors.New("clipboard: cannot lock file list")
		}
		defer pGlobalUnlk.Call(h)
		n, _, _ := pGlobalSize.Call(h)
		var e error
		out, e = decodeHDrop(append([]byte(nil), unsafe.Slice((*byte)(ptrAt(p)), int(n))...))
		return e
	})
	return out, err
}

// setClipboard replaces the clipboard with the given formats (id -> bytes).
func setClipboard(formats map[uint32][]byte) error {
	return withClipboard(func() error {
		if r, _, e := pEmptyClipboard.Call(); r == 0 {
			return fmt.Errorf("clipboard: empty failed: %w", e)
		}
		for id, data := range formats {
			h, _, e := pGlobalAlloc.Call(gmemMoveable, uintptr(len(data)))
			if h == 0 {
				return fmt.Errorf("clipboard: alloc failed: %w", e)
			}
			p, _, _ := pGlobalLock.Call(h)
			if p == 0 {
				pGlobalFree.Call(h)
				return errors.New("clipboard: cannot lock memory")
			}
			copy(unsafe.Slice((*byte)(ptrAt(p)), len(data)), data)
			pGlobalUnlk.Call(h)
			if r, _, e := pSetClipData.Call(uintptr(id), h); r == 0 {
				pGlobalFree.Call(h) // the clipboard owns h only on success
				return fmt.Errorf("clipboard: set failed: %w", e)
			}
		}
		return nil
	})
}

// writeClipboardImage offers the PNG under the registered "PNG" format and a CF_DIB for Office and Explorer.
func writeClipboardImage(b []byte) error {
	dib, err := pngToDIB(b)
	if err != nil {
		return err
	}
	name, _ := windows.UTF16PtrFromString("PNG")
	id, _, e := pRegisterFormat.Call(uintptr(unsafe.Pointer(name)))
	if id == 0 {
		return fmt.Errorf("clipboard: register PNG format: %w", e)
	}
	return setClipboard(map[uint32][]byte{uint32(id): b, cfDIB: dib})
}

// ptrAt turns an address handed out by the OS (locked global memory, COM objects) into a pointer.
func ptrAt(p uintptr) unsafe.Pointer { return *(*unsafe.Pointer)(unsafe.Pointer(&p)) }
