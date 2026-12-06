// Package kit is the Go side of the dkit contract: call(method, argsJSON) -> resultJSON | error, emit(event, data).
//
// Layers, by file prefix (one package, so Go has no folders for this):
//   - core:      router.go, events.go, app.go, memfile.go; no HTTP, no OS calls
//   - transport: devserver.go; HTTP/SSE host built on core
//   - feature:   feature_*.go; optional routes (folder picker, remote connect) bound onto a Router
package kit
