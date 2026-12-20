//go:build darwin

package kitwails

/*
#cgo CFLAGS: -x objective-c -fobjc-arc
#cgo LDFLAGS: -framework Cocoa
#import <Cocoa/Cocoa.h>
#include <stdlib.h>

// DcAppSwitch opens the app picked in the title bar switcher; the switcher itself stays on this app.
@interface DcAppSwitch : NSObject
@property(strong) NSArray<NSString *> *ids;
@property NSInteger mine;
- (void)pick:(NSSegmentedControl *)s;
@end

@implementation DcAppSwitch
- (void)pick:(NSSegmentedControl *)s {
	NSInteger i = s.selectedSegment;
	s.selectedSegment = self.mine;
	if (i < 0 || i == self.mine || (NSUInteger)i >= self.ids.count) return;
	NSURL *u = [[NSWorkspace sharedWorkspace] URLForApplicationWithBundleIdentifier:self.ids[i]];
	if (!u) { NSBeep(); return; } // not installed, or macOS has never seen it
	NSWorkspaceOpenConfiguration *c = [NSWorkspaceOpenConfiguration configuration];
	c.activates = YES;
	[[NSWorkspace sharedWorkspace] openApplicationAtURL:u configuration:c completionHandler:nil];
}
@end

static NSMutableArray<DcAppSwitch *> *appSwitches; // controls hold targets weakly, so this keeps every window's target alive

// addAppSwitch puts a segmented control with one segment per app where the window title was. names and ids are
// newline-separated and in the same order; the segment of the running app's bundle id is selected (none when unbundled).
static void addAppSwitch(void *win, const char *names, const char *ids) {
	NSString *nsNames = [NSString stringWithUTF8String:names];
	NSString *nsIds = [NSString stringWithUTF8String:ids];
	if (!nsNames || !nsIds) return;
	NSArray *n = [nsNames componentsSeparatedByString:@"\n"];
	NSArray *b = [nsIds componentsSeparatedByString:@"\n"];
	if (n.count == 0 || n.count != b.count) return;
	NSString *me = [[NSBundle mainBundle] bundleIdentifier];
	NSInteger mine = me ? [b indexOfObject:me] : NSNotFound;
	if (mine == NSNotFound) mine = -1;
	NSWindow *w = (__bridge NSWindow *)win;
	dispatch_async(dispatch_get_main_queue(), ^{
		if (!appSwitches) appSwitches = [NSMutableArray new];
		DcAppSwitch *sw = [DcAppSwitch new];
		sw.ids = b;
		sw.mine = mine;
		[appSwitches addObject:sw];
		NSSegmentedControl *seg = [NSSegmentedControl segmentedControlWithLabels:n trackingMode:NSSegmentSwitchTrackingSelectOne
			target:sw action:@selector(pick:)];
		seg.controlSize = NSControlSizeSmall;
		seg.font = [NSFont systemFontOfSize:[NSFont smallSystemFontSize]];
		seg.selectedSegment = mine;
		[seg sizeToFit];
		NSView *box = [[NSView alloc] initWithFrame:NSMakeRect(0, 0, seg.frame.size.width + 16, 28)];
		[seg setFrameOrigin:NSMakePoint(8, (28 - seg.frame.size.height) / 2)];
		[box addSubview:seg];
		NSTitlebarAccessoryViewController *vc = [NSTitlebarAccessoryViewController new];
		vc.view = box;
		vc.layoutAttribute = NSLayoutAttributeLeft;
		w.titleVisibility = NSWindowTitleHidden; // the selected segment names this app
		[w addTitlebarAccessoryViewController:vc];
	});
}
*/
import "C"

import (
	"strings"
	"unsafe"

	"github.com/wailsapp/wails/v3/pkg/application"
)

// addAppSwitch shows apps in the window's title bar, in place of the title.
func addAppSwitch(win *application.WebviewWindow, apps []App) {
	p := win.NativeWindow()
	if p == nil {
		return
	}
	var names, ids []string
	for _, a := range apps {
		names = append(names, strings.ReplaceAll(a.Name, "\n", " "))
		ids = append(ids, strings.ReplaceAll(a.BundleID, "\n", ""))
	}
	n, b := C.CString(strings.Join(names, "\n")), C.CString(strings.Join(ids, "\n"))
	defer C.free(unsafe.Pointer(n))
	defer C.free(unsafe.Pointer(b))
	C.addAppSwitch(p, n, b)
}

// The title bar holds the switcher on macOS, so there is no window menu and the bundle declares nothing to register.
func switchMenu([]App, int) *application.Menu { return nil }
func registerSelf([]App, int)                 {}
