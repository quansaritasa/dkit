package kit

import (
	"context"
	"crypto/rand"
	"crypto/subtle"
	"encoding/base64"
	"encoding/json"
	"fmt"
	"io"
	"net"
	"net/http"
	"strings"
	"time"
)

// NewToken returns a random URL-safe token.
func NewToken() string {
	b := make([]byte, 24)
	_, _ = rand.Read(b)
	return base64.RawURLEncoding.EncodeToString(b)
}

// HTTPHandler serves the app in a browser: static files, POST /kit/call and GET /kit/events (SSE).
// Page and assets are open; call and events need the token.
func HTTPHandler(app App, token string) http.Handler {
	app.Defaults()
	mux := http.NewServeMux()
	files := http.FileServerFS(Assets(app, Transport{Mode: "http"}))
	mux.HandleFunc("/", func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Cache-Control", "no-store")
		// page files are open to all; a sandboxed iframe (opaque origin) needs this to load its module scripts
		w.Header().Set("Access-Control-Allow-Origin", "*")
		files.ServeHTTP(w, r)
	})
	mux.HandleFunc("POST /kit/call", func(w http.ResponseWriter, r *http.Request) {
		if !authed(r.Header.Get("Authorization"), "Bearer "+token) {
			writeJSON(w, http.StatusUnauthorized, map[string]string{"error": "bad token"})
			return
		}
		var req struct {
			Method string          `json:"method"`
			Args   json.RawMessage `json:"args"`
		}
		if err := json.NewDecoder(io.LimitReader(r.Body, 8<<20)).Decode(&req); err != nil {
			writeJSON(w, http.StatusBadRequest, map[string]string{"error": "bad request body"})
			return
		}
		out, err := app.Router.Call(r.Context(), req.Method, req.Args)
		if err != nil {
			code := http.StatusInternalServerError
			if IsUser(err) {
				code = http.StatusBadRequest
			}
			writeJSON(w, code, map[string]string{"error": err.Error()})
			return
		}
		writeJSON(w, http.StatusOK, out)
	})
	mux.HandleFunc("GET /kit/events", func(w http.ResponseWriter, r *http.Request) {
		if !authed(r.URL.Query().Get("token"), token) {
			http.Error(w, "bad token", http.StatusUnauthorized)
			return
		}
		fl, ok := w.(http.Flusher)
		if !ok {
			http.Error(w, "streaming unsupported", http.StatusInternalServerError)
			return
		}
		w.Header().Set("Content-Type", "text/event-stream")
		w.Header().Set("Cache-Control", "no-store")
		ch := make(chan Event, 32)
		cancel := app.Events.Subscribe(func(e Event) {
			select {
			case ch <- e:
			default: // slow client: drop rather than block Emit
			}
		})
		defer cancel()
		fmt.Fprint(w, ": ok\n\n")
		fl.Flush()
		for {
			select {
			case <-r.Context().Done():
				return
			case e := <-ch:
				b, err := json.Marshal(e)
				if err != nil {
					continue
				}
				fmt.Fprintf(w, "data: %s\n\n", b)
				fl.Flush()
			}
		}
	})
	return mux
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
	srv := &http.Server{Handler: HTTPHandler(app, token), ReadHeaderTimeout: 10 * time.Second}
	go func() {
		<-ctx.Done()
		_ = srv.Close()
	}()
	host := ln.Addr().String()
	if strings.HasPrefix(host, "[::]") || strings.HasPrefix(host, "0.0.0.0") {
		host = "127.0.0.1" + host[strings.LastIndex(host, ":"):]
	}
	if out != nil {
		fmt.Fprintf(out, "%s: http://%s/#token=%s\n", app.Name, host, token)
	}
	if err := srv.Serve(ln); err != nil && err != http.ErrServerClosed {
		return err
	}
	return nil
}

func authed(got, want string) bool {
	return subtle.ConstantTimeCompare([]byte(got), []byte(want)) == 1
}

func writeJSON(w http.ResponseWriter, code int, v any) {
	b, err := json.Marshal(v)
	if err != nil {
		code, b = http.StatusInternalServerError, []byte(`{"error":"encode failed"}`)
	}
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.Header().Set("Cache-Control", "no-store")
	w.WriteHeader(code)
	_, _ = w.Write(b)
}
