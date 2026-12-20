//go:build darwin

package kitwails

/*
#cgo CFLAGS: -x objective-c -fobjc-arc
#cgo LDFLAGS: -framework Cocoa
#import <Cocoa/Cocoa.h>
#include <stdlib.h>

// dkTrash moves one path to the Trash; returns NULL on success or a malloc'd error text.
static char *dkTrash(const char *path) {
	@autoreleasepool {
		NSURL *u = [NSURL fileURLWithFileSystemRepresentation:path isDirectory:NO relativeToURL:nil];
		NSError *err = nil;
		if ([[NSFileManager defaultManager] trashItemAtURL:u resultingItemURL:nil error:&err]) return NULL;
		return strdup((err ? err.localizedDescription : @"unknown error").UTF8String);
	}
}
*/
import "C"

import (
	"errors"
	"fmt"
	"unsafe"
)

// trashPaths trashes every path; a failure does not stop the rest, all failures come back joined.
func trashPaths(paths []string) error {
	var errs []error
	for _, p := range paths {
		cp := C.CString(p)
		msg := C.dkTrash(cp)
		C.free(unsafe.Pointer(cp))
		if msg != nil {
			errs = append(errs, fmt.Errorf("trash %s: %s", p, C.GoString(msg)))
			C.free(unsafe.Pointer(msg))
		}
	}
	return errors.Join(errs...)
}
