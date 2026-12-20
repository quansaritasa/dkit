package kit

import (
	"bufio"
	"context"
	"crypto/tls"
	"encoding/json"
	"errors"
	"io"
	"io/fs"
	"net/http"
	"net/http/httptest"
	"regexp"
	"slices"
	"strings"
	"testing"
	"testing/fstest"
	"time"

	"github.com/quansaritasa/dkit/web"
)

func testApp() App {
	r := NewRouter()
	type in struct{ Name string }
	Bind(r, "hello", func(_ context.Context, a in) (any, error) {
		if a.Name == "" {
			return nil, Errorf("name is empty")
		}
		return map[string]string{"msg": "hi " + a.Name}, nil
	})
	r.Handle("boom", func(context.Context, json.RawMessage) (any, error) {
		return nil, errors.New("internal failure")
	})
	return App{Name: "t", Router: r, Web: fstest.MapFS{"index.html": {Data: []byte("<h1>app</h1>")}},
		Mount: map[string]fs.FS{"pack": fstest.MapFS{"a.js": {Data: []byte("pack")}}}}
}

func TestRouterBindAndErrors(t *testing.T) {
	r := testApp().Router
	out, err := r.CallJSON(context.Background(), "hello", `{"Name":"x"}`)
	if err != nil || out != `{"msg":"hi x"}` {
		t.Fatalf("got %q %v", out, err)
	}
	if _, err := r.Call(context.Background(), "hello", json.RawMessage(` null `)); !IsUser(err) || err.Error() != "name is empty" {
		t.Fatalf("whitespace null should decode zero value, got %v", err)
	}
	var zeroHub Hub
	got := 0
	cancel := zeroHub.Subscribe(func(Event) { got++ })
	zeroHub.Emit("x", 1)
	cancel()
	zeroHub.Emit("x", 2)
	if got != 1 {
		t.Fatalf("zero-value Hub: got %d events, want 1", got)
	}
	if _, err := r.Call(context.Background(), "hello", json.RawMessage(`{}`)); !IsUser(err) || err.Error() != "name is empty" {
		t.Fatalf("want user error, got %v", err)
	}
	if _, err := r.Call(context.Background(), "hello", json.RawMessage(`[1]`)); err == nil || !strings.Contains(err.Error(), "bad arguments") {
		t.Fatalf("want decode error, got %v", err)
	}
	if _, err := r.Call(context.Background(), "nope", nil); err == nil {
		t.Fatal("unknown method must fail")
	}
	defer func() {
		if recover() == nil {
			t.Fatal("duplicate route must panic")
		}
	}()
	r.Handle("hello", func(context.Context, json.RawMessage) (any, error) { return nil, nil })
}

func TestDevServerOpensPageFiles(t *testing.T) {
	srv := httptest.NewServer(HTTPHandler(testApp(), "tok"))
	defer srv.Close()
	res, err := http.Get(srv.URL + "/")
	if err != nil {
		t.Fatal(err)
	}
	res.Body.Close()
	if got := res.Header.Get("Access-Control-Allow-Origin"); got != "*" {
		t.Fatalf("a sandboxed iframe needs CORS on page files, got %q", got)
	}
}

func TestDevServer(t *testing.T) {
	srv := httptest.NewServer(HTTPHandler(testApp(), "tok"))
	defer srv.Close()
	get := func(path string) (int, string) {
		res, err := http.Get(srv.URL + path)
		if err != nil {
			t.Fatal(err)
		}
		defer res.Body.Close()
		b, _ := io.ReadAll(res.Body)
		return res.StatusCode, string(b)
	}
	if code, body := get("/"); code != 200 || !strings.Contains(body, "<h1>app</h1>") {
		t.Fatalf("index: %d %q", code, body)
	}
	if code, body := get("/kit/css/tokens.css"); code != 200 || !strings.Contains(body, "--k-accent") {
		t.Fatalf("kit.css: %d", code)
	}
	if code, body := get("/kit/transport.js"); code != 200 || body != "export const mode = \"http\";\nexport const bridge = \"\";\n" {
		t.Fatalf("transport: %d %q", code, body)
	}
	if code, body := get("/kit/pack/a.js"); code != 200 || body != "pack" {
		t.Fatalf("mount: %d %q", code, body)
	}
	if code, _ := get("/kit/md/md-editor.js"); code != 404 {
		t.Fatalf("unmounted pack must 404, got %d", code)
	}
	if code, _ := get("/kit/../../go.mod"); code == 200 {
		t.Fatal("traversal must not serve files")
	}
	post := func(tok, body string) (int, string) {
		req, _ := http.NewRequest("POST", srv.URL+"/kit/call", strings.NewReader(body))
		if tok != "" {
			req.Header.Set("Authorization", "Bearer "+tok)
		}
		res, err := http.DefaultClient.Do(req)
		if err != nil {
			t.Fatal(err)
		}
		defer res.Body.Close()
		b, _ := io.ReadAll(res.Body)
		return res.StatusCode, string(b)
	}
	if code, _ := post("", `{"method":"hello","args":{"Name":"a"}}`); code != 401 {
		t.Fatalf("no token: %d", code)
	}
	if code, _ := post("bad", `{"method":"hello"}`); code != 401 {
		t.Fatalf("bad token: %d", code)
	}
	if code, body := post("tok", `{"method":"hello","args":{"Name":"a"}}`); code != 200 || body != `{"msg":"hi a"}` {
		t.Fatalf("call: %d %q", code, body)
	}
	if code, body := post("tok", `{"method":"hello","args":{}}`); code != 400 || !strings.Contains(body, "name is empty") {
		t.Fatalf("user error: %d %q", code, body)
	}
	if code, body := post("tok", `{"method":"boom","args":{}}`); code != 500 || !strings.Contains(body, "internal error") || strings.Contains(body, "internal failure") {
		t.Fatalf("internal error must not leak details: %d %q", code, body)
	}
	if code, _ := post("tok", `{"method":"hello","args":{}} trailing`); code != 400 {
		t.Fatalf("trailing JSON must 400, got %d", code)
	}
	reqCross, _ := http.NewRequest("POST", srv.URL+"/kit/call", strings.NewReader(`{"method":"hello","args":{"Name":"a"}}`))
	reqCross.Header.Set("Authorization", "Bearer tok")
	reqCross.Header.Set("Origin", "https://evil.example")
	if res, err := http.DefaultClient.Do(reqCross); err != nil {
		t.Fatal(err)
	} else {
		res.Body.Close()
		if res.StatusCode != 403 {
			t.Fatalf("cross-origin call must 403, got %d", res.StatusCode)
		}
	}
}

func TestEventsStream(t *testing.T) {
	app := testApp()
	app.Defaults()
	srv := httptest.NewServer(HTTPHandler(app, "tok"))
	defer srv.Close()
	if res, err := http.Get(srv.URL + "/kit/events?token=x"); err != nil {
		t.Fatal(err)
	} else {
		res.Body.Close()
		if res.StatusCode != 401 {
			t.Fatalf("events without token: %d", res.StatusCode)
		}
	}
	res, err := http.Get(srv.URL + "/kit/events?token=tok")
	if err != nil {
		t.Fatal(err)
	}
	defer res.Body.Close()
	rd := bufio.NewReader(res.Body)
	if line, _ := rd.ReadString('\n'); !strings.HasPrefix(line, ": ok") {
		t.Fatalf("hello line %q", line)
	}
	go func() {
		time.Sleep(50 * time.Millisecond)
		app.Events.Emit("bad", make(chan int)) // unmarshalable: skipped rather than sending malformed JSON
		app.Events.Emit("ping", map[string]int{"n": 1})
	}()
	for {
		line, err := rd.ReadString('\n')
		if err != nil {
			t.Fatal(err)
		}
		if strings.HasPrefix(line, "data: ") {
			if strings.TrimSpace(line) != `data: {"name":"ping","data":{"n":1}}` {
				t.Fatalf("event %q", line)
			}
			return
		}
	}
}

func TestAssetsWailsTransportAndThemeList(t *testing.T) {
	f, err := Assets(testApp(), Transport{Mode: "wails", Bridge: "x/y.Bridge.Call"}).Open("kit/transport.js")
	if err != nil {
		t.Fatal(err)
	}
	b, _ := io.ReadAll(f)
	if string(b) != "export const mode = \"wails\";\nexport const bridge = \"x/y.Bridge.Call\";\n" {
		t.Fatalf("transport %q", b)
	}
	if _, err := Assets(App{}, Transport{Mode: "http"}).Open("index.html"); !errors.Is(err, fs.ErrNotExist) {
		t.Fatalf("nil Web must return fs.ErrNotExist, got %v", err)
	}
	css, _ := fs.ReadFile(web.Files, "css/tokens.css")
	m := regexp.MustCompile(`--k-themes: "([^"]*)"`).FindStringSubmatch(string(css))
	if m == nil {
		t.Fatal("tokens.css must declare --k-themes")
	}
	themes := strings.Fields(m[1])
	for _, th := range []string{"light", "dark"} {
		if !slices.Contains(themes, th) {
			t.Fatalf("--k-themes %q must list %s", m[1], th)
		}
	}
	for _, th := range themes {
		if !strings.Contains(string(css), `[data-theme="`+th+`"]`) {
			t.Fatalf("theme %s is listed in --k-themes but has no [data-theme] block", th)
		}
	}
}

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
