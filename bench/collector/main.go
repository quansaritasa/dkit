// collector stamps every ping from a bench app with the host clock, so all stacks share one timeline.
// Pings: POST /launch /ready /result /mem with an optional JSON body. Output: the file named by argv[1]; listens on $ADDR (default loopback).
package main

import (
	"encoding/json"
	"io"
	"log"
	"net/http"
	"os"
	"time"
)

func main() {
	path, addr := "results/sim/raw.jsonl", "127.0.0.1:8099"
	if len(os.Args) > 1 {
		path = os.Args[1]
	}
	if a := os.Getenv("ADDR"); a != "" {
		addr = a
	}
	out, err := os.OpenFile(path, os.O_APPEND|os.O_CREATE|os.O_WRONLY, 0o644)
	if err != nil {
		log.Fatal(err)
	}
	http.HandleFunc("/", func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Access-Control-Allow-Origin", "*")
		w.Header().Set("Access-Control-Allow-Headers", "*")
		if r.Method == http.MethodOptions {
			return
		}
		body, _ := io.ReadAll(r.Body)
		if !json.Valid(body) {
			body = []byte("{}")
		}
		line, _ := json.Marshal(map[string]any{"t": time.Now().UnixMicro(), "path": r.URL.Path, "body": json.RawMessage(body)})
		out.Write(append(line, '\n'))
	})
	log.Fatal(http.ListenAndServe(addr, nil))
}
