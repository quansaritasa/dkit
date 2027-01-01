package kit

import (
	"crypto/sha256"
	"encoding/hex"
	"io/fs"
	"net/http"
	"strings"
	"sync"

	"github.com/quansaritasa/dkit/web"
)

// setCache picks the Cache-Control of a static file. Embedded kit files change only with the
// binary, so the browser revalidates them by ETag (304, no body). App files, mounts,
// transport.js and a disk-backed kit (dev edits) stay no-store.
func setCache(h http.Header, path string, embedded bool, mounts map[string]fs.FS) {
	rest, isKit := strings.CutPrefix(path, "/kit/")
	pack, _, _ := strings.Cut(rest, "/")
	if _, mounted := mounts[pack]; embedded && isKit && !mounted && rest != "transport.js" {
		h.Set("Cache-Control", "no-cache")
		h.Set("ETag", kitETag())
		return
	}
	h.Set("Cache-Control", "no-store")
}

// kitETag is one content hash of the embedded kit, shared by all its files.
var kitETag = sync.OnceValue(func() string {
	h := sha256.New()
	_ = fs.WalkDir(web.Files, ".", func(p string, d fs.DirEntry, err error) error {
		if err != nil || d.IsDir() {
			return err
		}
		b, err := fs.ReadFile(web.Files, p)
		h.Write([]byte(p + "\x00"))
		h.Write(b)
		return err
	})
	return `"` + hex.EncodeToString(h.Sum(nil)[:12]) + `"`
})
