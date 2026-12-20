package kitwails

// webviewFieldPath is how the Windows PDF export reaches Wails' ICoreWebView2 by reflection:
// WebviewWindow.impl (-> *windowsWebviewWindow) .chromium (-> *edge.Chromium) .webview (-> *ICoreWebView2).
// Pinned to Wails v3.0.0; TestWebviewFieldPath fails when an upgrade renames a field.
var webviewFieldPath = []string{"impl", "chromium", "webview"}
