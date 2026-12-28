//go:build js && wasm

package kit

import (
	"context"
	"encoding/json"
	"log"
	"syscall/js"
)

// ServeWasm exposes app to the page as globalThis.dkitWasm and blocks forever. The page-side loader
// (packages/wasm-host/host.js) waits for it; kit.js then reaches Go through the "wasm" transport:
//
//	dkitWasm.call(method, argsJSON) -> Promise<string>  JSON result; rejects with Error(message)
//	dkitWasm.listen(cb(name, dataJSON)) -> off()        every Hub event as (name, JSON string)
//
// Errors map as in the dev server: a user error keeps its message, anything else is "internal error".
func ServeWasm(app App) {
	app.Defaults()
	host := js.Global().Get("Object").New()
	host.Set("call", js.FuncOf(func(_ js.Value, args []js.Value) any {
		return wasmCall(app, args)
	}))
	host.Set("listen", js.FuncOf(func(_ js.Value, args []js.Value) any {
		return wasmListen(app, args)
	}))
	js.Global().Set("dkitWasm", host)
	select {}
}

// wasmCall runs one route in its own goroutine and returns a Promise of the JSON result.
func wasmCall(app App, args []js.Value) any {
	if len(args) < 2 {
		return rejected("bad request")
	}
	method, raw := args[0].String(), args[1].String()
	executor := js.FuncOf(func(_ js.Value, p []js.Value) any {
		resolve, reject := p[0], p[1]
		go func() {
			out, err := callSafe(context.Background(), app.Router, method, json.RawMessage(raw))
			if err == nil {
				var b []byte
				if b, err = json.Marshal(out); err == nil {
					resolve.Invoke(string(b))
					return
				}
			}
			msg := "internal error"
			if IsUser(err) {
				msg = err.Error()
			} else {
				log.Printf("kit: %s: %v", method, err)
			}
			reject.Invoke(js.Global().Get("Error").New(msg))
		}()
		return nil
	})
	defer executor.Release() // the Promise constructor runs it synchronously
	return js.Global().Get("Promise").New(executor)
}

func rejected(msg string) any {
	return js.Global().Get("Promise").Call("reject", js.Global().Get("Error").New(msg))
}

// wasmListen forwards every Hub event to cb(name, dataJSON) and returns the unsubscribe function.
func wasmListen(app App, args []js.Value) any {
	if len(args) < 1 || args[0].Type() != js.TypeFunction {
		return nil
	}
	cb := args[0]
	cancel := app.Events.Subscribe(func(ev Event) {
		b, err := json.Marshal(ev.Data)
		if err != nil {
			return
		}
		cb.Invoke(ev.Name, string(b))
	})
	var off js.Func
	off = js.FuncOf(func(js.Value, []js.Value) any {
		cancel()
		off.Release()
		return nil
	})
	return off
}
