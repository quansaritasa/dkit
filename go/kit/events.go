package kit

import (
	"log"
	"sync"
)

// Event is pushed from Go to the page; kit.on(name, fn) receives Data.
type Event struct {
	Name string `json:"name"`
	Data any    `json:"data"`
}

// Hub fans events out to sinks (the Wails runtime, dev-server SSE clients, tests).
type Hub struct {
	mu    sync.Mutex
	next  int
	sinks map[int]func(Event)
}

// NewHub returns an empty Hub.
func NewHub() *Hub { return &Hub{sinks: map[int]func(Event){}} }

// Emit sends an event to every sink. Sinks must not block; panics in one sink are isolated.
func (h *Hub) Emit(name string, data any) {
	h.mu.Lock()
	fns := make([]func(Event), 0, len(h.sinks))
	for _, f := range h.sinks {
		fns = append(fns, f)
	}
	h.mu.Unlock()
	ev := Event{Name: name, Data: data}
	for _, f := range fns {
		deliver(f, ev)
	}
}

func deliver(fn func(Event), ev Event) {
	defer func() {
		if r := recover(); r != nil {
			log.Printf("kit: event sink panic for %q: %v", ev.Name, r)
		}
	}()
	fn(ev)
}

// Subscribe adds a sink and returns its cancel func. Panics if fn is nil.
func (h *Hub) Subscribe(fn func(Event)) (cancel func()) {
	if fn == nil {
		panic("kit: nil event sink")
	}
	h.mu.Lock()
	if h.sinks == nil {
		h.sinks = map[int]func(Event){}
	}
	id := h.next
	h.next++
	h.sinks[id] = fn
	h.mu.Unlock()
	return func() {
		h.mu.Lock()
		delete(h.sinks, id)
		h.mu.Unlock()
	}
}
