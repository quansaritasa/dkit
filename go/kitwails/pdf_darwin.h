#ifndef DKIT_PDF_DARWIN_H
#define DKIT_PDF_DARWIN_H
#include <stdint.h>

// dkExportPDF finds the WKWebView under the NSWindow and renders it to PDF on the main thread.
// The result arrives through goPDFDone(id, bytes, len, err); bytes/err are malloc'd and freed by the Go side.
// Returns non-zero when no WKWebView was found (goPDFDone is then not called).
int dkExportPDF(void *nsWindow, uintptr_t id);
void goPDFDone(uintptr_t id, void *data, int len, char *err);

#endif
