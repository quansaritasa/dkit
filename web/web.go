// Package web is the dkit UI kit (kit.css, kit.js and their css/, js/ and qr/ modules) as an fs.FS,
// for Go hosts. Non-Go hosts use the same files directly (npm package or a copy under /kit/).
package web

import (
	"embed"
	"io/fs"
)

//go:embed kit.css kit.js css js qr reply spec
var files embed.FS

// Files is the kit root: kit.css, kit.js, css/*, js/*, qr/*, spec/* (control contracts). Serve it under /kit/.
var Files fs.FS = files
