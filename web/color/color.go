// Package color is the optional color-picker pack: vendored color-picker (~73 KB).
// Mount it, load its CSS and import its module:
//
//	app.Mount = map[string]fs.FS{"color": color.Files}
//
//	<link rel="stylesheet" href="/kit/color/color-picker.css">
//	import ColorPicker from "/kit/color/color-picker.js";
package color

import (
	"embed"
	"io/fs"
)

//go:embed color-picker.js color-picker.css LICENSE
var files embed.FS

// Files is the pack root (color-picker.js, color-picker.css).
var Files fs.FS = files
