// Desktop build (Wails v3). First time: go mod tidy, then go build (or go run .).
package main

import (
	"log"

	myapp "example.com/myapp"
	"github.com/quansaritasa/dkit/go/kitwails"
)

func main() {
	if err := kitwails.Run(myapp.New(), kitwails.Options{Tray: false}); err != nil {
		log.Fatal(err)
	}
}
