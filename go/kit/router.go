// Package kit is a small desktop app framework: one method router shared by every
// transport (Wails binding, browser dev server, tests), an event hub, and a web kit
// (kit.css themes/components/effects + kit.js helpers) served under /kit/.
package kit

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"sort"
	"sync"
)

// Handler handles one named method. args is the raw JSON object sent by the page.
type Handler func(ctx context.Context, args json.RawMessage) (any, error)

// Router maps method names ("repos", "backlog/add") to handlers.
type Router struct {
	mu     sync.RWMutex
	routes map[string]Handler
}

func NewRouter() *Router { return &Router{routes: map[string]Handler{}} }

// Handle registers h under name. A second registration of the same name panics.
func (r *Router) Handle(name string, h Handler) {
	r.mu.Lock()
	defer r.mu.Unlock()
	if _, dup := r.routes[name]; dup {
		panic("kit: duplicate route " + name)
	}
	r.routes[name] = h
}

// Bind registers a typed handler: args decode into T before fn runs.
func Bind[T any](r *Router, name string, fn func(ctx context.Context, in T) (any, error)) {
	r.Handle(name, func(ctx context.Context, raw json.RawMessage) (any, error) {
		var in T
		if trimmed := bytes.TrimSpace(raw); len(trimmed) > 0 && !bytes.Equal(trimmed, []byte("null")) {
			if err := json.Unmarshal(trimmed, &in); err != nil {
				return nil, Errorf("bad arguments: %v", err)
			}
		}
		return fn(ctx, in)
	})
}

// Call runs the named method. Unknown names return an *Error.
func (r *Router) Call(ctx context.Context, name string, args json.RawMessage) (any, error) {
	r.mu.RLock()
	h, ok := r.routes[name]
	r.mu.RUnlock()
	if !ok {
		return nil, Errorf("unknown method %q", name)
	}
	return h(ctx, args)
}

// CallJSON is Call with JSON text in and out; transports use it.
func (r *Router) CallJSON(ctx context.Context, name, args string) (string, error) {
	out, err := r.Call(ctx, name, json.RawMessage(args))
	if err != nil {
		return "", err
	}
	b, err := json.Marshal(out)
	return string(b), err
}

// Names lists registered methods, sorted.
func (r *Router) Names() []string {
	r.mu.RLock()
	defer r.mu.RUnlock()
	out := make([]string, 0, len(r.routes))
	for k := range r.routes {
		out = append(out, k)
	}
	sort.Strings(out)
	return out
}

// Error is a user-facing error: its message is shown to the user as is.
type Error struct{ Msg string }

func (e *Error) Error() string { return e.Msg }

func Errorf(format string, a ...any) error { return &Error{Msg: fmt.Sprintf(format, a...)} }

// IsUser reports whether err is (or wraps) a user-facing *Error.
func IsUser(err error) bool {
	var e *Error
	return errors.As(err, &e)
}
