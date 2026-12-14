package kit

import (
	"context"
	"errors"
	"strings"
	"testing"
)

type fakeChat struct{ calls []string }

func (f *fakeChat) Modes() []map[string]string { return []map[string]string{{"id": "a"}} }
func (f *fakeChat) Open(mode string, args map[string]string) (string, []map[string]string, bool, error) {
	return "t1", nil, true, nil
}
func (f *fakeChat) Send(mode string, args map[string]string, text string, emit func(map[string]any)) (string, error) {
	if text == "" {
		return "", errors.New("the message is empty")
	}
	emit(map[string]any{"kind": "done", "thread": "t1"})
	return "t1", nil
}
func (f *fakeChat) Stop(thread string) bool { return thread == "t1" }
func (f *fakeChat) Approve(thread, request string, allow bool) error {
	f.calls = append(f.calls, thread+" "+request)
	return nil
}
func (f *fakeChat) Reset(string, map[string]string) error { return nil }
func (f *fakeChat) SetPrompt(mode, prompt string) error {
	f.calls = append(f.calls, mode+"="+prompt)
	return nil
}

func TestBindChat(t *testing.T) {
	r, f := NewRouter(), &fakeChat{}
	var events []string
	BindChat(r, func(name string, _ any) { events = append(events, name) }, f)
	call := func(name, args string) (string, error) { return r.CallJSON(context.Background(), name, args) }
	for _, c := range [][3]string{
		{"chat/modes", `{}`, `"id":"a"`},
		{"chat/open", `{"mode":"a","args":{"repo":"x"}}`, `"busy":true`},
		{"chat/send", `{"mode":"a","text":"hi"}`, `"thread":"t1"`},
		{"chat/stop", `{"thread":"t1"}`, `"stopped":true`},
		{"chat/approve", `{"thread":"t1","request":"r1","allow":true}`, `true`},
		{"chat/reset", `{"mode":"a"}`, `true`},
		{"chat/prompt", `{"mode":"a","prompt":"be brief"}`, `"id":"a"`},
	} {
		out, err := call(c[0], c[1])
		if err != nil || !strings.Contains(out, c[2]) {
			t.Errorf("%s: %s %v", c[0], out, err)
		}
	}
	if len(events) != 1 || events[0] != "chat:event" {
		t.Errorf("events %v", events)
	}
	if strings.Join(f.calls, ",") != "t1 r1,a=be brief" {
		t.Errorf("calls %v", f.calls)
	}
	if _, err := call("chat/send", `{"mode":"a"}`); err == nil || !IsUser(err) {
		t.Errorf("want a user error, got %v", err)
	}
}

func TestBindChatOpenNilRows(t *testing.T) {
	r := NewRouter()
	BindChat(r, func(string, any) {}, &fakeChat{})
	out, err := r.CallJSON(context.Background(), "chat/open", `{"mode":"a"}`)
	if err != nil || !strings.Contains(out, `"rows":[]`) {
		t.Errorf("want empty rows array, got %s %v", out, err)
	}
}
