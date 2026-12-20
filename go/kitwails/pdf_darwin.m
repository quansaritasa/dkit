//go:build darwin

#import <Cocoa/Cocoa.h>
#import <WebKit/WebKit.h>
#include <stdlib.h>
#include <string.h>
#include "pdf_darwin.h"

static WKWebView *dkFindWebView(NSView *v) {
	if ([v isKindOfClass:[WKWebView class]]) return (WKWebView *)v;
	for (NSView *s in v.subviews) {
		WKWebView *w = dkFindWebView(s);
		if (w) return w;
	}
	return nil;
}

int dkExportPDF(void *nsWindow, uintptr_t id) {
	NSWindow *win = (__bridge NSWindow *)nsWindow;
	__block int missing = 0;
	void (^run)(void) = ^{
		WKWebView *web = dkFindWebView(win.contentView);
		if (!web) { missing = 1; return; }
		[web createPDFWithConfiguration:[WKPDFConfiguration new] completionHandler:^(NSData *d, NSError *e) {
			if (d) {
				void *p = malloc(d.length ? d.length : 1);
				memcpy(p, d.bytes, d.length);
				goPDFDone(id, p, (int)d.length, NULL);
			} else {
				goPDFDone(id, NULL, 0, strdup((e ? e.localizedDescription : @"PDF export failed").UTF8String));
			}
		}];
	};
	if ([NSThread isMainThread]) run(); else dispatch_sync(dispatch_get_main_queue(), run);
	return missing;
}
