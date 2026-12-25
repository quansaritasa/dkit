// Package md is the optional markdown pack: vendored md-editor + marked + highlight.js + DOMPurify (~300 KB).
// Mount it and load its files to make kit.markdown() render markdown:
//
//	app.Mount = map[string]fs.FS{"md": md.Files}
//
//	<link rel="stylesheet" href="/kit/md/md-editor.css">
//	<link rel="stylesheet" href="/kit/md/themes/modern.css">
//	<link rel="stylesheet" href="/kit/md/base.css">
//	<script src="/kit/md/marked.min.js"></script>
//	<script src="/kit/md/highlight.min.js"></script>
//	<script src="/kit/md/purify.min.js"></script>
//	<script src="/kit/md/md-editor.js"></script>
package md

import (
	"embed"
	"io/fs"
)

//go:embed md-editor.js md-editor.css base.css mermaid.css mermaid-modern.css mermaid-charts.css marked.min.js highlight.min.js purify.min.js themes LICENSE marked-LICENSE.md highlight-LICENSE dompurify-LICENSE
var files embed.FS

// Files is the pack root (md-editor.js, md-editor.css, base.css, themes/, marked.min.js, highlight.min.js, purify.min.js).
var Files fs.FS = files
