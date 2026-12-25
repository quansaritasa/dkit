package kit

import (
	"bufio"
	"context"
	"encoding/json"
	"errors"
	"io"
	"io/fs"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"testing/fstest"
)

func TestSecurityAndLifecycle(t *testing.T) {
	// Empty token must panic (fail closed)
	func() {
		defer func() {
			if recover() == nil {
				t.Fatal("HTTPHandler with empty token must panic")
			}
		}()
		HTTPHandler(testApp(), "")
	}()
	// Nil handler / sink must panic
	func() {
		defer func() {
			if recover() == nil {
				t.Fatal("Router.Handle(nil) must panic")
			}
		}()
		NewRouter().Handle("x", nil)
	}()
	func() {
		defer func() {
			if recover() == nil {
				t.Fatal("Hub.Subscribe(nil) must panic")
			}
		}()
		NewHub().Subscribe(nil)
	}()
	// CallJSON rejects malformed JSON for raw handlers
	r := NewRouter()
	r.Handle("raw", func(_ context.Context, a json.RawMessage) (any, error) { return string(a), nil })
	if _, err := r.CallJSON(context.Background(), "raw", "{bad"); !IsUser(err) {
		t.Fatalf("CallJSON invalid JSON must return user error, got %v", err)
	}
	// Hub isolates panicking sinks
	h := NewHub()
	delivered := 0
	h.Subscribe(func(Event) { panic("boom") })
	h.Subscribe(func(Event) { delivered++ })
	h.Emit("x", 1)
	if delivered != 1 {
		t.Fatalf("panicking sink blocked delivery: got %d", delivered)
	}
	// overlay validates fs.ValidPath and clones Mount
	app := testApp()
	fsys := Assets(app, Transport{Mode: "http"})
	app.Mount["extra"] = fstest.MapFS{"x.js": {Data: []byte("x")}}
	if _, err := fsys.Open("kit/extra/x.js"); err == nil {
		t.Fatal("Assets must clone Mount map")
	}
	if _, err := fsys.Open("../secret"); !errors.Is(err, fs.ErrInvalid) {
		t.Fatalf("invalid path must return fs.ErrInvalid, got %v", err)
	}
	// Serve starts and shuts down cleanly on ctx cancel
	ctx, cancel := context.WithCancel(context.Background())
	pr, pw := io.Pipe()
	done := make(chan error, 1)
	go func() {
		err := Serve(ctx, testApp(), "127.0.0.1:0", "", pw)
		_ = pw.Close()
		done <- err
	}()
	line, err := bufio.NewReader(pr).ReadString('\n')
	_ = pr.Close()
	if err != nil {
		t.Fatalf("reading Serve URL: %v", err)
	}
	cancel()
	if err := <-done; err != nil {
		t.Fatalf("Serve returned error: %v", err)
	}
	if !strings.Contains(line, "#token=") {
		t.Fatalf("Serve output missing token URL: %q", line)
	}
	// Bearer header works on /kit/events
	app2 := testApp()
	app2.Defaults()
	srv := httptest.NewServer(HTTPHandler(app2, "secret"))
	defer srv.Close()
	req, _ := http.NewRequest("GET", srv.URL+"/kit/events", nil)
	req.Header.Set("Authorization", "Bearer secret")
	res, err := http.DefaultClient.Do(req)
	if err != nil {
		t.Fatal(err)
	}
	res.Body.Close()
	if res.StatusCode != 200 {
		t.Fatalf("events with Authorization Bearer must 200, got %d", res.StatusCode)
	}
}
