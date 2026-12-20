package kit

import (
	"context"
	"crypto/rand"
	"crypto/subtle"
	"encoding/base64"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"log"
	"net"
	"net/http"
	"net/url"
	"strings"
	"sync/atomic"
	"time"
)

const (
	maxCallBytes     = 8 << 20
	maxSSEClients    = 64
	sseBufferSize    = 128
	sseHeartbeat     = 30 * time.Second
	sseWriteTimeout  = 10 * time.Second
	callReadTimeout  = 30 * time.Second
	shutdownTimeout  = 5 * time.Second
)

// NewToken returns a random URL-safe token.
func NewToken() string {
	b := make([]byte, 24)
	_, _ = rand.Read(b)
	return base64.RawURLEncoding.EncodeToString(b)
}

// HTTPHandler serves the app in a browser: static files, POST /kit/call and GET /kit/events (SSE).
// Page and assets are open; call and events require a non-empty bearer token.
func HTTPHandler(app App, token string) http.Handler {
	if token == "" {
		panic("kit: HTTPHandler requires a non-empty token")
	}
	app.Defaults()
	mux := http.NewServeMux()
	files := http.FileServerFS(Assets(app, Transport{Mode: "http"}))
	var sseClients atomic.Int64
	var eventID atomic.Uint64
	mux.HandleFunc("/", func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Cache-Control", "no-store")
		w.Header().Set("X-Content-Type-Options", "nosniff")
		w.Header().Set("Referrer-Policy", "no-referrer")
		// page files are open to all; a sandboxed iframe (opaque origin) needs this to load its module scripts
		w.Header().Set("Access-Control-Allow-Origin", "*")
		files.ServeHTTP(w, r)
	})
	mux.HandleFunc("POST /kit/call", func(w http.ResponseWriter, r *http.Request) {
		rc := http.NewResponseController(w)
		_ = rc.SetReadDeadline(time.Now().Add(callReadTimeout))
		if !sameOrigin(r) {
			w.Header().Set("Connection", "close")
			writeJSON(w, http.StatusForbidden, map[string]string{"error": "bad origin"})
			return
		}
		if !authed(r.Header.Get("Authorization"), "Bearer "+token) {
			w.Header().Set("Connection", "close")
			writeJSON(w, http.StatusUnauthorized, map[string]string{"error": "bad token"})
			return
		}
		r.Body = http.MaxBytesReader(w, r.Body, maxCallBytes)
		var req struct {
			Method string          `json:"method"`
			Args   json.RawMessage `json:"args"`
		}
		dec := json.NewDecoder(r.Body)
		if err := dec.Decode(&req); err != nil {
			w.Header().Set("Connection", "close")
			var mbe *http.MaxBytesError
			if errors.As(err, &mbe) {
				writeJSON(w, http.StatusRequestEntityTooLarge, map[string]string{"error": "request too large"})
				return
			}
			writeJSON(w, http.StatusBadRequest, map[string]string{"error": "bad request body"})
			return
		}
		if err := dec.Decode(&struct{}{}); err != io.EOF {
			w.Header().Set("Connection", "close")
			var mbe *http.MaxBytesError
			if errors.As(err, &mbe) {
				writeJSON(w, http.StatusRequestEntityTooLarge, map[string]string{"error": "request too large"})
				return
			}
			writeJSON(w, http.StatusBadRequest, map[string]string{"error": "bad request body"})
			return
		}
		_ = rc.SetReadDeadline(time.Time{})
		out, err := callSafe(r.Context(), app.Router, req.Method, req.Args)
		if err != nil {
			if IsUser(err) {
				writeJSON(w, http.StatusBadRequest, map[string]string{"error": err.Error()})
				return
			}
			log.Printf("kit: %s: %v", req.Method, err)
			writeJSON(w, http.StatusInternalServerError, map[string]string{"error": "internal error"})
			return
		}
		writeJSON(w, http.StatusOK, out)
	})
	mux.HandleFunc("GET /kit/events", func(w http.ResponseWriter, r *http.Request) {
		if !sameOrigin(r) {
			http.Error(w, "bad origin", http.StatusForbidden)
			return
		}
		if !authed(r.Header.Get("Authorization"), "Bearer "+token) && !authed(r.URL.Query().Get("token"), token) {
			http.Error(w, "bad token", http.StatusUnauthorized)
			return
		}
		if !canFlush(w) {
			http.Error(w, "streaming unsupported", http.StatusInternalServerError)
			return
		}
		if sseClients.Add(1) > maxSSEClients {
			sseClients.Add(-1)
			http.Error(w, "too many event clients", http.StatusServiceUnavailable)
			return
		}
		defer sseClients.Add(-1)
		w.Header().Set("Content-Type", "text/event-stream")
		w.Header().Set("Cache-Control", "no-store")
		w.Header().Set("X-Content-Type-Options", "nosniff")
		ch := make(chan Event, sseBufferSize)
		var dropped atomic.Bool
		cancel := app.Events.Subscribe(func(e Event) {
			select {
			case ch <- e:
			default: // slow client: record overflow rather than blocking Emit
				dropped.Store(true)
			}
		})
		defer cancel()
		rc := http.NewResponseController(w)
		writeSSE := func(format string, args ...any) bool {
			_ = rc.SetWriteDeadline(time.Now().Add(sseWriteTimeout))
			defer func() { _ = rc.SetWriteDeadline(time.Time{}) }()
			if _, err := fmt.Fprintf(w, format, args...); err != nil {
				return false
			}
			return rc.Flush() == nil
		}
		if !writeSSE(": ok\n\n") {
			return
		}
		ping := time.NewTicker(sseHeartbeat)
		defer ping.Stop()
		for {
			select {
			case <-r.Context().Done():
				return
			case <-ping.C:
				if !writeSSE(": ping\n\n") {
					return
				}
			case e := <-ch:
				if dropped.Swap(false) {
					if !writeSSE(": dropped\n\n") {
						return
					}
				}
				b, err := json.Marshal(e)
				if err != nil {
					continue
				}
				id := eventID.Add(1)
				if !writeSSE("id: %d\ndata: %s\n\n", id, b) {
					return
				}
			}
		}
	})
	return mux
}

func callSafe(ctx context.Context, r *Router, method string, args json.RawMessage) (out any, err error) {
	defer func() {
		if rec := recover(); rec != nil {
			err = fmt.Errorf("panic: %v", rec)
		}
	}()
	return r.Call(ctx, method, args)
}

func canFlush(w http.ResponseWriter) bool {
	for w != nil {
		if _, ok := w.(http.Flusher); ok {
			return true
		}
		u, ok := w.(interface{ Unwrap() http.ResponseWriter })
		if !ok {
			return false
		}
		w = u.Unwrap()
	}
	return false
}

func sameOrigin(r *http.Request) bool {
	orig := r.Header.Get("Origin")
	if orig == "" {
		return true
	}
	if r.Host == "" {
		return false
	}
	u, err := url.Parse(orig)
	if err != nil || u.User != nil || u.Host == "" || u.Path != "" || u.RawQuery != "" || u.Fragment != "" {
		return false
	}
	if u.Scheme != "http" && u.Scheme != "https" {
		return false
	}
	if r.TLS != nil && u.Scheme != "https" {
		return false
	}
	defPort := "80"
	if u.Scheme == "https" {
		defPort = "443"
	}
	origHP, ok1 := normalizeHostPort(u.Host, defPort)
	reqHP, ok2 := normalizeHostPort(r.Host, defPort)
	return ok1 && ok2 && origHP == reqHP
}

func normalizeHostPort(hostport, defaultPort string) (string, bool) {
	if hostport == "" {
		return "", false
	}
	h, p, err := net.SplitHostPort(hostport)
	if err != nil {
		if strings.HasPrefix(hostport, "[") && strings.HasSuffix(hostport, "]") {
			h = hostport[1 : len(hostport)-1]
		} else if strings.Contains(hostport, ":") {
			return "", false
		} else {
			h = hostport
		}
		p = defaultPort
	}
	if h == "" || p == "" {
		return "", false
	}
	return net.JoinHostPort(strings.ToLower(h), p), true
}

// Serve runs the browser dev server until ctx ends. It prints the URL (token in the #fragment).
func Serve(ctx context.Context, app App, addr, token string, out io.Writer) error {
	if token == "" {
		token = NewToken()
	}
	ln, err := net.Listen("tcp", addr)
	if err != nil {
		return err
	}
	srv := &http.Server{
		Handler:           HTTPHandler(app, token),
		ReadHeaderTimeout: 10 * time.Second,
		IdleTimeout:       60 * time.Second,
		MaxHeaderBytes:    64 << 10,
		BaseContext:       func(net.Listener) context.Context { return ctx },
	}
	done := make(chan struct{})
	shutDone := make(chan struct{})
	go func() {
		defer close(shutDone)
		select {
		case <-ctx.Done():
			shutCtx, cancel := context.WithTimeout(context.Background(), shutdownTimeout)
			defer cancel()
			_ = srv.Shutdown(shutCtx)
		case <-done:
		}
	}()
	host := ln.Addr().String()
	if strings.HasPrefix(host, "[::]") || strings.HasPrefix(host, "0.0.0.0") {
		host = "127.0.0.1" + host[strings.LastIndex(host, ":"):]
	}
	if out != nil {
		fmt.Fprintf(out, "%s: http://%s/#token=%s\n", app.Name, host, token)
	}
	err = srv.Serve(ln)
	close(done)
	<-shutDone
	if err != nil && err != http.ErrServerClosed {
		return err
	}
	return nil
}

func authed(got, want string) bool {
	if want == "" {
		return false
	}
	return subtle.ConstantTimeCompare([]byte(got), []byte(want)) == 1
}

func writeJSON(w http.ResponseWriter, code int, v any) {
	b, err := json.Marshal(v)
	if err != nil {
		code, b = http.StatusInternalServerError, []byte(`{"error":"encode failed"}`)
	}
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.Header().Set("Cache-Control", "no-store")
	w.Header().Set("X-Content-Type-Options", "nosniff")
	w.Header().Set("Referrer-Policy", "no-referrer")
	w.WriteHeader(code)
	_, _ = w.Write(b)
}
