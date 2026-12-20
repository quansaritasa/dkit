//go:build windows

package kitwails

import (
	"errors"
	"fmt"
	"unsafe"

	"golang.org/x/sys/windows"
)

const (
	foDelete          = 3
	fofSilent         = 0x4
	fofNoConfirmation = 0x10
	fofAllowUndo      = 0x40
	fofNoErrorUI      = 0x400
)

// shFileOpStruct is SHFILEOPSTRUCTW (packed on 32-bit, natural alignment on 64-bit matches Go's layout).
type shFileOpStruct struct {
	Hwnd                 uintptr
	Func                 uint32
	From                 *uint16
	To                   *uint16
	Flags                uint16
	AnyOperationsAborted int32
	NameMappings         uintptr
	ProgressTitle        *uint16
}

var pSHFileOperation = windows.NewLazySystemDLL("shell32.dll").NewProc("SHFileOperationW")

// recycle sends the paths to the Recycle Bin in one operation.
func recycle(paths []string) error {
	from, err := buildPFrom(paths)
	if err != nil {
		return err
	}
	op := shFileOpStruct{Func: foDelete, From: &from[0], Flags: fofAllowUndo | fofNoConfirmation | fofNoErrorUI | fofSilent}
	r, _, _ := pSHFileOperation.Call(uintptr(unsafe.Pointer(&op)))
	if r != 0 {
		return fmt.Errorf("trash: SHFileOperation failed with code 0x%x", r)
	}
	if op.AnyOperationsAborted != 0 {
		return errors.New("trash: operation aborted, some paths were not moved")
	}
	return nil
}
