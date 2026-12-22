// Package filelist arranges a folder's files for a file browser: the viewer kind and
// Types key of a name, eight sort modes, the Types filter, and grouping by folder, date,
// type or none. Pure functions, no I/O. Ported from Qview (fs-list.js, treeview.js,
// filtermenu.js) by way of dview.
package filelist

import (
	"path/filepath"
	"strings"
)

func set(words ...string) map[string]bool {
	m := make(map[string]bool, len(words))
	for _, w := range words {
		m[w] = true
	}
	return m
}

// Extension sets, from Qview's doc-ext.js and media-ext.js.
var (
	imageExt = set("png", "jpg", "jpeg", "jfif", "apng", "gif", "webp", "svg", "avif", "heic", "heif", "bmp", "ico")
	videoExt = set("mp4", "webm", "mov", "m4v", "ogv", "mkv", "3gp")
	audioExt = set("mp3", "m4a", "aac", "wav", "flac", "ogg", "oga", "opus")
	bookExt  = set("epub", "mobi", "prc", "azw")
	codeExt  = set("adoc", "bash", "bat", "c", "cc", "cfg", "cjs", "cmd", "conf", "config", "cpp", "cs",
		"csproj", "css", "dart", "diff", "editorconfig", "env", "ex", "exs", "fish", "gitattributes", "gitignore",
		"go", "gradle", "h", "hpp", "htaccess", "htm", "html", "ini", "java", "js", "json", "jsonc", "jsonl", "jsx",
		"kt", "kts", "less", "log", "lua", "mjs", "nfo", "npmrc", "patch", "php", "pl", "properties", "props",
		"ps1", "psd1", "psm1", "py", "r", "rb", "rs", "rst", "sass", "scala", "scss", "sh", "sln", "sql", "srt",
		"svelte", "swift", "targets", "temp", "template", "tex", "tf", "tmp", "toml", "tpl", "ts", "tsx", "vb",
		"vtt", "vue", "xml", "yaml", "yml", "zsh")
	codeNames = set("dockerfile", "gemfile", "jenkinsfile", "license", "makefile", "procfile", "rakefile",
		"readme", "vagrantfile")
)

// Ext is the lower-case extension without its dot, "" when there is none.
func Ext(name string) string {
	if i := strings.LastIndexByte(name, '.'); i >= 0 {
		return strings.ToLower(name[i+1:])
	}
	return ""
}

// Kind is the viewer a file opens in: file (md, txt), pdf, epub, image, video, audio,
// docx, zip, csv or code. "" means no viewer. Order matters: .svg is a picture, not code.
func Kind(name string) string {
	name = filepath.Base(name)
	e := Ext(name)
	switch {
	case e == "md" || e == "txt":
		return "file"
	case e == "pdf":
		return "pdf"
	case bookExt[e]:
		return "epub"
	case imageExt[e]:
		return "image"
	case videoExt[e]:
		return "video"
	case audioExt[e]:
		return "audio"
	case e == "docx":
		return "docx"
	case e == "zip":
		return "zip"
	case e == "csv" || e == "tsv":
		return "csv"
	}
	lower := strings.ToLower(name)
	if codeExt[e] || codeNames[lower] || strings.HasPrefix(lower, ".env.") {
		return "code"
	}
	return ""
}

// IsText reports a file that is plain text on disk: md, txt, csv, tsv and code.
func IsText(name string) bool {
	k := Kind(name)
	return k == "file" || k == "csv" || k == "code"
}

// TypeKeys are the Types filter boxes, in menu order. kit.js FILE_GLYPHS uses the same keys.
var TypeKeys = []string{"md", "txt", "code", "csv", "image", "video", "audio", "pdf", "epub", "docx", "zip"}

// TypeGroupOrder is the order of type group headers; "other" comes last.
var TypeGroupOrder = []string{"md", "txt", "code", "csv", "docx", "pdf", "epub", "image", "video", "audio", "zip", "other"}

// TypeLabels names each type group.
var TypeLabels = map[string]string{
	"md": "Markdown", "txt": "Plain text", "code": "Code & config", "csv": "Table", "docx": "Word",
	"pdf": "PDF", "epub": "EPUB", "image": "Image", "video": "Video", "audio": "Audio", "zip": "Archive", "other": "Other",
}

// TypeKey maps a file name to its Types key, or "other".
func TypeKey(name string) string {
	switch k := Kind(name); k {
	case "file":
		if Ext(name) == "md" {
			return "md"
		}
		return "txt"
	case "":
		return "other"
	default:
		return k
	}
}
