package kit

import (
	"os"
	"syscall"
	"unsafe"
)

var (
	kernel32        = syscall.NewLazyDLL("kernel32.dll")
	getLogicalDrive = kernel32.NewProc("GetLogicalDrives")
	getDriveType    = kernel32.NewProc("GetDriveTypeW")
)

const driveFixed = 3

// driveRoots returns the mounted drive roots ("C:\", "E:\", …) without touching the drives.
func driveRoots() []string {
	roots := []string{}
	mask, _, _ := getLogicalDrive.Call()
	for i := 0; i < 26; i++ {
		if mask&(1<<i) != 0 {
			roots = append(roots, string(rune('A'+i))+`:\`)
		}
	}
	return roots
}

// folderScanRoots is where repos are searched: fixed local drives (network, optical and removable drives can stall
// os.ReadDir), plus the home folder, whose repos sit too deep to be reached from the drive root.
func folderScanRoots() []string {
	roots := []string{}
	for _, r := range driveRoots() {
		p, err := syscall.UTF16PtrFromString(r)
		if err != nil {
			continue
		}
		if t, _, _ := getDriveType.Call(uintptr(unsafe.Pointer(p))); t == driveFixed {
			roots = append(roots, r)
		}
	}
	if home, err := os.UserHomeDir(); err == nil {
		roots = append(roots, home)
	}
	return roots
}
