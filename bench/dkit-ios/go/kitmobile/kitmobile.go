// Package kitmobile is the dkit iOS host core: the same kit.Router the desktop hosts use,
// behind one exported function that gomobile turns into a Swift throwing call.
package kitmobile

import (
	"bytes"
	"context"
	"encoding/json"
	"net/http"
	"time"

	"github.com/quansaritasa/dkit/go/kit"
)

// Host is the collector address; device builds set it with -ldflags "-X".
var Host = "127.0.0.1"

var router = newRouter()

// Call runs a router method; args and the result are JSON text (the dkit contract).
func Call(method, args string) (string, error) {
	return router.CallJSON(context.Background(), method, args)
}

func newRouter() *kit.Router {
	r := kit.NewRouter()
	kit.Bind(r, "sieve", func(_ context.Context, in struct{ N int }) (any, error) {
		t := time.Now()
		return map[string]any{"count": sieve(in.N), "ms": float64(time.Since(t).Microseconds()) / 1000}, nil
	})
	// report forwards a ping to the bench collector; Go's net/http is not subject to ATS.
	kit.Bind(r, "report", func(_ context.Context, in struct {
		Path string
		Body json.RawMessage
	}) (any, error) {
		resp, err := http.Post("http://"+Host+":8099"+in.Path, "application/json", bytes.NewReader(in.Body))
		if err == nil {
			resp.Body.Close()
		}
		return nil, err
	})
	return r
}

func sieve(n int) int {
	composite := make([]bool, n+1)
	count := 0
	for i := 2; i <= n; i++ {
		if composite[i] {
			continue
		}
		count++
		for j := i * i; j <= n; j += i {
			composite[j] = true
		}
	}
	return count
}
