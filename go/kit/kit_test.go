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
	r.Handle("hello", nil)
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
	if code, body := post("tok", `{"method":"boom","args":{}}`); code != 500 || !strings.Contains(body, "internal failure") {
		t.Fatalf("internal error: %d %q", code, body)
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
