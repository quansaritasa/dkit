//go:build darwin

package kitwails

/*
#cgo CFLAGS: -x objective-c -fobjc-arc
#cgo LDFLAGS: -framework Cocoa
#import <Cocoa/Cocoa.h>
#include <stdlib.h>
#include <string.h>

static NSPasteboard *dkPB(const char *name) {
	if (!name || !*name) return [NSPasteboard generalPasteboard];
	return [NSPasteboard pasteboardWithName:[NSString stringWithUTF8String:name]];
}

// dkReadFiles returns the file URLs as NUL-terminated paths back to back (malloc'd; caller frees), *len = byte count.
static char *dkReadFiles(const char *name, int *len) {
	@autoreleasepool {
		*len = 0;
		NSDictionary *opt = @{NSPasteboardURLReadingFileURLsOnlyKey: @YES};
		NSArray *urls = [dkPB(name) readObjectsForClasses:@[NSURL.class] options:opt];
		NSMutableData *buf = [NSMutableData data];
		for (NSURL *u in urls) {
			const char *p = u.path.fileSystemRepresentation;
			[buf appendBytes:p length:strlen(p) + 1];
		}
		if (buf.length == 0) return NULL;
		char *out = malloc(buf.length);
		memcpy(out, buf.bytes, buf.length);
		*len = (int)buf.length;
		return out;
	}
}

// dkWriteFiles takes NUL-terminated paths back to back; returns 0 on success.
static int dkWriteFiles(const char *name, const char *paths, int len) {
	@autoreleasepool {
		NSMutableArray *urls = [NSMutableArray array];
		for (int i = 0; i < len; i += (int)strlen(paths + i) + 1)
			[urls addObject:[NSURL fileURLWithFileSystemRepresentation:paths + i isDirectory:NO relativeToURL:nil]];
		NSPasteboard *pb = dkPB(name);
		[pb clearContents];
		return [pb writeObjects:urls] ? 0 : 1;
	}
}

// dkWriteImage puts the PNG on the pasteboard as an NSImage (TIFF) and keeps the original public.png bytes.
static int dkWriteImage(const char *name, const void *png, int len) {
	@autoreleasepool {
		NSData *d = [NSData dataWithBytes:png length:len];
		NSImage *img = [[NSImage alloc] initWithData:d];
		if (!img) return 2;
		NSPasteboard *pb = dkPB(name);
		[pb clearContents];
		if (![pb writeObjects:@[img]]) return 1;
		[pb addTypes:@[NSPasteboardTypePNG] owner:nil];
		return [pb setData:d forType:NSPasteboardTypePNG] ? 0 : 1;
	}
}

static void *dkReadPNG(const char *name, int *len) {
	@autoreleasepool {
		*len = 0;
		NSData *d = [dkPB(name) dataForType:NSPasteboardTypePNG];
		if (!d.length) return NULL;
		void *out = malloc(d.length);
		memcpy(out, d.bytes, d.length);
		*len = (int)d.length;
		return out;
	}
}

static void dkRelease(const char *name) {
	if (name && *name) [dkPB(name) releaseGlobally];
}
*/
import "C"

import (
	"bytes"
	"errors"
	"unsafe"

	"github.com/wailsapp/wails/v3/pkg/application"
)

func platformOps() ops {
	return ops{
		readFiles:  func() ([]string, error) { return pbReadFiles("") },
		writeFiles: func(p []string) error { return pbWriteFiles("", p) },
		writeImage: func(b []byte) error { return pbWriteImage("", b) },
		trash:      trashPaths,
		exportPDF:  exportPDFMac,
		print:      func(w *application.WebviewWindow) error { return w.Print() },
	}
}

// pbReadFiles reads file URLs from the named pasteboard ("" = general).
func pbReadFiles(name string) ([]string, error) {
	cn := C.CString(name)
	defer C.free(unsafe.Pointer(cn))
	var n C.int
	p := C.dkReadFiles(cn, &n)
	if p == nil {
		return nil, nil
	}
	defer C.free(unsafe.Pointer(p))
	var out []string
	for _, s := range bytes.Split(C.GoBytes(unsafe.Pointer(p), n), []byte{0}) {
		if len(s) > 0 {
			out = append(out, string(s))
		}
	}
	return out, nil
}

func pbWriteFiles(name string, paths []string) error {
	cn := C.CString(name)
	defer C.free(unsafe.Pointer(cn))
	var buf []byte
	for _, p := range paths {
		buf = append(append(buf, p...), 0)
	}
	if len(buf) == 0 {
		return errors.New("no paths")
	}
	if C.dkWriteFiles(cn, (*C.char)(unsafe.Pointer(&buf[0])), C.int(len(buf))) != 0 {
		return errors.New("clipboard: writing files failed")
	}
	return nil
}

func pbWriteImage(name string, png []byte) error {
	if len(png) == 0 {
		return errors.New("empty image")
	}
	cn := C.CString(name)
	defer C.free(unsafe.Pointer(cn))
	switch C.dkWriteImage(cn, unsafe.Pointer(&png[0]), C.int(len(png))) {
	case 0:
		return nil
	case 2:
		return errors.New("clipboard: image data cannot be decoded")
	}
	return errors.New("clipboard: writing image failed")
}

func pbReadPNG(name string) []byte {
	cn := C.CString(name)
	defer C.free(unsafe.Pointer(cn))
	var n C.int
	p := C.dkReadPNG(cn, &n)
	if p == nil {
		return nil
	}
	defer C.free(p)
	return C.GoBytes(p, n)
}

func pbRelease(name string) {
	cn := C.CString(name)
	defer C.free(unsafe.Pointer(cn))
	C.dkRelease(cn)
}
