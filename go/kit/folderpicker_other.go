//go:build !windows

package kit

import "os"

// driveRoots is empty off Windows: there is a single "/" tree.
func driveRoots() []string { return []string{} }

// folderScanRoots is where repos are searched: the home folder.
func folderScanRoots() []string {
	if home, err := os.UserHomeDir(); err == nil {
		return []string{home}
	}
	return nil
}
