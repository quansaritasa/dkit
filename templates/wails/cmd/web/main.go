// Browser dev server: go run ./cmd/web, open the printed URL. Same routes as the desktop build.
package main

import (
	"context"
	"flag"
	"fmt"
	"os"
	"os/signal"

	myapp "example.com/myapp"
	"github.com/quansaritasa/dkit/go/kit"
)

func main() {
	addr := flag.String("addr", "127.0.0.1:8765", "listen address")
	flag.Parse()
	ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt)
	defer stop()
	if err := kit.Serve(ctx, myapp.New(), *addr, "", os.Stdout); err != nil {
		fmt.Fprintln(os.Stderr, err)
		os.Exit(1)
	}
}
