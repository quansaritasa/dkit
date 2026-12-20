//go:build windows

package kitwails

import (
	"errors"
	"fmt"
	"reflect"
	"sync"
	"syscall"
	"time"
	"unsafe"

	"github.com/wailsapp/wails/v3/pkg/application"
	"golang.org/x/sys/windows"
)

const (
	pdfTimeout       = 30 * time.Second
	vtQueryInterface = 0
	vtRelease        = 2
	vtPrintToPdf     = 80 // 3 IUnknown + 58 ICoreWebView2 + 7 _2 + 5 _3 + 4 _4 + 2 _5 + 1 _6
)

// IID of ICoreWebView2_7 {79C24D83-09A3-45B1-88FB-0AE3CBEC2B2D}.
var iidWebView7 = windows.GUID{Data1: 0x79C24D83, Data2: 0x09A3, Data3: 0x45B1, Data4: [8]byte{0x88, 0xFB, 0x0A, 0xE3, 0xCB, 0xEC, 0x2B, 0x2D}}

// pdfHandler is a hand-built ICoreWebView2PrintToPdfCompletedHandler: a vtable pointer first, then Go state.
type pdfHandler struct {
	vtbl *[4]uintptr
	done chan error
}

var (
	pdfMu      sync.Mutex // one export at a time: the callback finds its handler through pdfCurrent
	pdfCurrent *pdfHandler
	pdfVtbl    = [4]uintptr{
		syscall.NewCallback(func(this, iid, out uintptr) uintptr { return 0x80004002 }), // E_NOINTERFACE
		syscall.NewCallback(func(this uintptr) uintptr { return 1 }),                    // AddRef: lifetime is Go's
		syscall.NewCallback(func(this uintptr) uintptr { return 1 }),                    // Release
		syscall.NewCallback(func(this, errCode, ok uintptr) uintptr {
			h := pdfCurrent
			if h != nil {
				if errCode != 0 || ok == 0 {
					h.done <- fmt.Errorf("pdf: PrintToPdf failed (HRESULT 0x%x)", uint32(errCode))
				} else {
					h.done <- nil
				}
			}
			return 0
		}),
	}
)

// webviewPtr walks webviewFieldPath by reflection to Wails' *ICoreWebView2; any miss is an error.
func webviewPtr(win *application.WebviewWindow) (ptr uintptr, err error) {
	defer func() {
		if r := recover(); r != nil {
			err = fmt.Errorf("pdf: cannot reach the WebView2 (Wails layout changed): %v", r)
		}
	}()
	v := reflect.ValueOf(win)
	for _, name := range webviewFieldPath {
		for v.Kind() == reflect.Pointer || v.Kind() == reflect.Interface {
			if v.IsNil() {
				return 0, errors.New("pdf: webview not created yet")
			}
			v = v.Elem()
		}
		v = v.FieldByName(name)
		if !v.IsValid() {
			return 0, fmt.Errorf("pdf: Wails has no field %q", name)
		}
	}
	if v.Kind() != reflect.Pointer || v.IsNil() {
		return 0, errors.New("pdf: webview not created yet")
	}
	return v.Pointer(), nil
}

func vcall(obj uintptr, idx int, args ...uintptr) uintptr {
	vtbl := *(*uintptr)(ptrAt(obj))
	fn := *(*uintptr)(ptrAt(vtbl + uintptr(idx)*unsafe.Sizeof(uintptr(0))))
	r, _, _ := syscall.SyscallN(fn, append([]uintptr{obj}, args...)...)
	return r
}

func exportPDFWin(win *application.WebviewWindow, path string) error {
	wv, err := webviewPtr(win)
	if err != nil {
		return err
	}
	p16, err := windows.UTF16PtrFromString(path)
	if err != nil {
		return err
	}
	pdfMu.Lock()
	defer pdfMu.Unlock()
	h := &pdfHandler{vtbl: &pdfVtbl, done: make(chan error, 1)}
	pdfCurrent = h
	defer func() { pdfCurrent = nil }()
	var wv7 uintptr
	var callErr error
	application.InvokeSync(func() { // WebView2 calls belong on the UI thread
		if hr := vcall(wv, vtQueryInterface, uintptr(unsafe.Pointer(&iidWebView7)), uintptr(unsafe.Pointer(&wv7))); hr != 0 || wv7 == 0 {
			callErr = errors.New("pdf: this WebView2 runtime has no PrintToPdf (needs ICoreWebView2_7)")
			return
		}
		if hr := vcall(wv7, vtPrintToPdf, uintptr(unsafe.Pointer(p16)), 0, uintptr(unsafe.Pointer(h))); hr != 0 {
			callErr = fmt.Errorf("pdf: PrintToPdf rejected (HRESULT 0x%x)", uint32(hr))
		}
	})
	if wv7 != 0 {
		defer vcall(wv7, vtRelease)
	}
	if callErr != nil {
		return callErr
	}
	select {
	case err := <-h.done:
		return err
	case <-time.After(pdfTimeout):
		return errors.New("pdf: export timed out")
	}
}
