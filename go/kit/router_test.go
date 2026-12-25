package kit

import (
	"context"
	"encoding/json"
	"errors"
	"io/fs"
	"strings"
	"testing"
	"testing/fstest"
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
