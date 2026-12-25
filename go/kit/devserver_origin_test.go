package kit

import (
	"bufio"
	"context"
	"crypto/tls"
	"encoding/json"
	"io"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"
)

func TestDevServerOriginAndDrain(t *testing.T) {
	cases := []struct {
		name   string
		origin string
		host   string
		tls    bool
		want   bool
	}{
		{"same hostport", "http://127.0.0.1:8080", "127.0.0.1:8080", false, true},
		{"https default port", "https://example.com", "example.com:443", false, true},
		{"http default port", "http://example.com", "example.com:80", false, true},
		{"scheme port mismatch", "http://example.com", "example.com:443", false, false},
		{"empty host null origin", "null", "", false, false},
		{"non-http scheme", "javascript://127.0.0.1:8080", "127.0.0.1:8080", false, false},
		{"origin with path", "http://127.0.0.1:8080/evil", "127.0.0.1:8080", false, false},
		{"origin with userinfo", "http://u@127.0.0.1:8080", "127.0.0.1:8080", false, false},
		{"ipv6 same", "http://[::1]:8080", "[::1]:8080", false, true},
		{"tls https ok", "https://example.com", "example.com", true, true},
		{"tls downgrade blocked", "http://example.com", "example.com", true, false},
	}
	for _, tc := range cases {
		r := httptest.NewRequest("POST", "/kit/call", nil)
		r.Host = tc.host
		if tc.tls {
			r.TLS = &tls.ConnectionState{}
		}
		r.Header.Set("Origin", tc.origin)
		if got := sameOrigin(r); got != tc.want {
			t.Fatalf("%s: sameOrigin(%q, %q, tls=%v) = %v, want %v", tc.name, tc.origin, tc.host, tc.tls, got, tc.want)
		}
	}
	// 401/403 and bad/oversized trailing bodies close connection
	for _, tc := range []struct {
		name   string
		origin string
		auth   string
		body   string
		code   int
	}{
		{"bad origin", "https://evil.example", "Bearer tok", `{"method":"x"}`, 403},
		{"bad token", "", "Bearer wrong", `{"method":"x"}`, 401},
		{"bad json", "", "Bearer tok", "{bad", 400},
		{"oversized trailing", "", "Bearer tok", `{"method":"x"}` + strings.Repeat(" ", maxCallBytes), 413},
	} {
		rec := httptest.NewRecorder()
		req := httptest.NewRequest("POST", "/kit/call", strings.NewReader(tc.body))
		if tc.origin != "" {
			req.Header.Set("Origin", tc.origin)
		}
		req.Header.Set("Authorization", tc.auth)
		HTTPHandler(testApp(), "tok").ServeHTTP(rec, req)
		if rec.Code != tc.code || rec.Header().Get("Connection") != "close" {
			t.Fatalf("%s: code=%d want=%d conn=%q", tc.name, rec.Code, tc.code, rec.Header().Get("Connection"))
		}
	}
	// Serve waits for in-flight handler drain before returning
	started := make(chan struct{})
	release := make(chan struct{})
	finished := make(chan struct{})
	app := App{Name: "drain", Router: NewRouter(), Events: NewHub()}
	app.Router.Handle("slow", func(context.Context, json.RawMessage) (any, error) {
		close(started)
		<-release
		close(finished)
		return "ok", nil
	})
	ctx, cancel := context.WithCancel(context.Background())
	pr, pw := io.Pipe()
	serveDone := make(chan error, 1)
	go func() {
		err := Serve(ctx, app, "127.0.0.1:0", "tok", pw)
		_ = pw.Close()
		serveDone <- err
	}()
	line, err := bufio.NewReader(pr).ReadString('\n')
	_ = pr.Close()
	if err != nil {
		t.Fatal(err)
	}
	baseURL := strings.TrimSpace(strings.Split(strings.TrimPrefix(line, "drain: "), "#")[0])
	reqDone := make(chan int, 1)
	go func() {
		r, _ := http.NewRequest("POST", baseURL+"kit/call", strings.NewReader(`{"method":"slow"}`))
		r.Header.Set("Authorization", "Bearer tok")
		resp, err := http.DefaultClient.Do(r)
		if err != nil {
			reqDone <- -1
			return
		}
		resp.Body.Close()
		reqDone <- resp.StatusCode
	}()
	<-started
	cancel()
	select {
	case <-serveDone:
		t.Fatal("Serve returned before in-flight handler drained")
	case <-time.After(30 * time.Millisecond):
	}
	close(release)
	<-finished
	if err := <-serveDone; err != nil {
		t.Fatalf("Serve error: %v", err)
	}
	if code := <-reqDone; code != 200 {
		t.Fatalf("in-flight request got %d, want 200", code)
	}
}
