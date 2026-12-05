// Package inspector is the optional ui-inspector pack: vendored ui-inspector (~325 KB).
// Mount it and load its script; kit.js then binds Ctrl/Cmd + Shift + , and Ctrl/Cmd + \ to toggle it:
//
//	app.Mount = map[string]fs.FS{"inspector": inspector.Files}
//
//	<script src="/kit/inspector/ui-inspector.js"></script>
package inspector

import (
	"embed"
	"io/fs"
)

//go:embed ui-inspector.js LICENSE
var files embed.FS

// Files is the pack root (ui-inspector.js, LICENSE).
var Files fs.FS = files
