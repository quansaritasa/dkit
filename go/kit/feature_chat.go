package kit

import "context"

// ChatBackend is what an app supplies for kit.chatbox. It uses only standard-library types, so an agent
// library can implement it without importing dkit (github.com/quansaritasa/dagent/chat.Hub does).
type ChatBackend interface {
	// Modes lists id, label, prompt (in force), default, and custom = "1" for an overridden prompt.
	Modes() []map[string]string
	// Open returns a conversation: its thread id, rows (role user|bot|tool|error|approval) and whether a reply is running.
	Open(mode string, args map[string]string) (thread string, rows []map[string]string, busy bool, err error)
	// Send starts a reply and returns at once. emit gets events with kind and thread; it must not block.
	Send(mode string, args map[string]string, text string, emit func(map[string]any)) (thread string, err error)
	Stop(thread string) bool
	Approve(thread, request string, allow bool) error
	Reset(mode string, args map[string]string) error
	// SetPrompt overrides a mode's system prompt; "" restores the default.
	SetPrompt(mode, prompt string) error
}

type chatIn struct {
	Mode    string            `json:"mode"`
	Args    map[string]string `json:"args"`
	Text    string            `json:"text"`
	Thread  string            `json:"thread"`
	Request string            `json:"request"`
	Allow   bool              `json:"allow"`
	Prompt  string            `json:"prompt"`
}

// chatErr shows a backend error to the user: every one of them is about something they asked for.
func chatErr(err error) error {
	if err == nil || IsUser(err) {
		return err
	}
	return &Error{Msg: err.Error(), Err: err}
}

func modesOrEmpty(m []map[string]string) []map[string]string {
	if m == nil {
		return []map[string]string{}
	}
	return m
}

// BindChat registers the "chat/*" routes of kit.chatbox. Replies stream as "chat:event" events through emit
// (an App's Events.Emit). The chat drives an agent on this machine, so bind it only on a transport that
// already authenticates the page.
func BindChat(r *Router, emit func(name string, data any), b ChatBackend) {
	if b == nil {
		panic("kit: BindChat requires a non-nil ChatBackend")
	}
	if emit == nil {
		panic("kit: BindChat requires a non-nil emit function")
	}
	Bind(r, "chat/modes", func(context.Context, chatIn) (any, error) { return modesOrEmpty(b.Modes()), nil })
	Bind(r, "chat/open", func(_ context.Context, in chatIn) (any, error) {
		thread, rows, busy, err := b.Open(in.Mode, in.Args)
		if rows == nil {
			rows = []map[string]string{}
		}
		return map[string]any{"thread": thread, "rows": rows, "busy": busy}, chatErr(err)
	})
	Bind(r, "chat/send", func(_ context.Context, in chatIn) (any, error) {
		thread, err := b.Send(in.Mode, in.Args, in.Text, func(ev map[string]any) { emit("chat:event", ev) })
		return map[string]any{"thread": thread}, chatErr(err)
	})
	Bind(r, "chat/stop", func(_ context.Context, in chatIn) (any, error) {
		return map[string]any{"stopped": b.Stop(in.Thread)}, nil
	})
	Bind(r, "chat/approve", func(_ context.Context, in chatIn) (any, error) {
		return true, chatErr(b.Approve(in.Thread, in.Request, in.Allow))
	})
	Bind(r, "chat/reset", func(_ context.Context, in chatIn) (any, error) {
		return true, chatErr(b.Reset(in.Mode, in.Args))
	})
	Bind(r, "chat/prompt", func(_ context.Context, in chatIn) (any, error) {
		if err := b.SetPrompt(in.Mode, in.Prompt); err != nil {
			return nil, chatErr(err)
		}
		return modesOrEmpty(b.Modes()), nil
	})
}
