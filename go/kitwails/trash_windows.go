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
	// fofWantNukeWarning makes the shell ask before it destroys an item it cannot recycle (over the bin's size
	// limit). Without it FOF_NOCONFIRMATION deletes such items for good and still reports success.
	fofWantNukeWarning = 0x4000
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

// recycle sends the paths to the Recycle Bin in one operation. It never deletes for good on its own: a path on a
// drive with no Recycle Bin fails before anything moves, and the shell asks before destroying anything else.
func recycle(paths []string) error {
	for _, p := range paths {
		if err := onRecycleDrive(p); err != nil {
			return err
		}
	}
	from, err := buildPFrom(paths)
	if err != nil {
		return err
	}
	op := shFileOpStruct{Func: foDelete, From: &from[0], Flags: fofAllowUndo | fofNoConfirmation | fofWantNukeWarning | fofNoErrorUI | fofSilent}
	r, _, _ := pSHFileOperation.Call(uintptr(unsafe.Pointer(&op)))
	if r != 0 {
		return fmt.Errorf("trash: SHFileOperation failed with code 0x%x", r)
	}
	if op.AnyOperationsAborted != 0 {
		return errors.New("trash: operation aborted, some paths were not moved")
	}
	return nil
}

// onRecycleDrive fails unless p is on a local fixed drive: network shares and removable media have no Recycle Bin,
// so the shell would delete their items for good.
func onRecycleDrive(p string) error {
	name, err := windows.UTF16PtrFromString(p)
	if err != nil {
		return err
	}
	root := make([]uint16, 1024)
	if err := windows.GetVolumePathName(name, &root[0], uint32(len(root))); err != nil {
		return fmt.Errorf("trash: %s: %w", p, err)
	}
	if windows.GetDriveType(&root[0]) != windows.DRIVE_FIXED {
		return fmt.Errorf("trash: %s is not on a local drive, so it cannot go to the Recycle Bin; nothing was deleted", p)
	}
	return nil
}
