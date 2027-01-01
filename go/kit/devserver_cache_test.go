package kit

import (
	"net/http"
	"net/http/httptest"
	"testing"
	"testing/fstest"
)

func getCached(t *testing.T, url, etag string) *http.Response {
	t.Helper()
	req, _ := http.NewRequest("GET", url, nil)
	if etag != "" {
		req.Header.Set("If-None-Match", etag)
	}
	res, err := http.DefaultClient.Do(req)
	if err != nil {
		t.Fatal(err)
	}
	res.Body.Close()
	return res
}

func TestEmbeddedKitRevalidatesByETag(t *testing.T) {
	srv := httptest.NewServer(HTTPHandler(testApp(), "tok"))
	defer srv.Close()
	res := getCached(t, srv.URL+"/kit/kit.js", "")
	etag := res.Header.Get("ETag")
	if res.StatusCode != 200 || etag == "" || res.Header.Get("Cache-Control") != "no-cache" {
		t.Fatalf("embedded kit file: status %d, etag %q, cache %q", res.StatusCode, etag, res.Header.Get("Cache-Control"))
	}
	if res = getCached(t, srv.URL+"/kit/kit.js", etag); res.StatusCode != http.StatusNotModified {
		t.Fatalf("matching If-None-Match: status %d, want 304", res.StatusCode)
	}
	for _, p := range []string{"/", "/kit/transport.js", "/kit/pack/a.js"} {
		if res = getCached(t, srv.URL+p, ""); res.Header.Get("Cache-Control") != "no-store" || res.Header.Get("ETag") != "" {
			t.Errorf("%s: cache %q etag %q, want no-store and no etag", p, res.Header.Get("Cache-Control"), res.Header.Get("ETag"))
		}
	}
}

func TestDiskKitStaysNoStore(t *testing.T) {
	app := testApp()
	app.Kit = fstest.MapFS{"kit.js": {Data: []byte("dev")}}
	srv := httptest.NewServer(HTTPHandler(app, "tok"))
	defer srv.Close()
	if res := getCached(t, srv.URL+"/kit/kit.js", ""); res.Header.Get("Cache-Control") != "no-store" || res.Header.Get("ETag") != "" {
		t.Fatalf("disk kit: cache %q etag %q, want no-store", res.Header.Get("Cache-Control"), res.Header.Get("ETag"))
	}
}
