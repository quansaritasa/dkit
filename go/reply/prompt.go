package reply

import (
	"strings"
	"sync"
)

// Styles a turn can use. Confirm is the default and the fallback for any unknown name.
const (
	StyleConfirm = "confirm"
	StyleDirect  = "direct"
	styleBrief   = "brief" // retired: its short-reply lines now live in Direct, so it maps there
)

// base is the JSON Lines format every style shares. It replaces text-art such as a boxed header,
// which the page cannot align, with data the page draws itself.
const base = `This format overrides every other instruction about reply format, headers, boxes, borders or closing markers.
Format every reply as JSON Lines: one complete JSON object per line, no code fence around them, no text outside them.
Objects:
{"t":"header","model":"<your model>","repo":"<repo name>","skill":"<skill name or manual>","task":"<task id, omit if none>","text":"<one line: what you are doing>"}
` + objMD + objTable + objCode + `{"t":"choice","text":"<question>","options":[{"label":"Yes","value":"<message sent if picked>"},{"label":"No","value":"No"}]}
` + objChart + `{"t":"plan","steps":[{"text":"<one step, short>","status":"todo|doing|done"}]}
` + objEnd + `Start with one header object and finish with one end object. Prefer table over a Markdown table. Use a choice object, placed just before end, whenever you need the user to pick: 2 to 9 options, no key (the page labels them a, b, c in order), value is the exact reply it sends. List your recommended option first, so it is always a, and keep that same order in any chart points and table rows about those options. Mark your recommended option with "pick":true on one option only.
` + chartRule + `
Plan rule: for any task with 3 or more steps, send a plan object right after the header. Send the whole plan again with updated statuses in every reply while any step is not done, each time a step starts or finishes. That includes a reply to a background-task or system notification, not only to a user message. Within one reply the page shows only the newest plan; an earlier reply keeps its old plan, so a reply that leaves it out leaves a step stuck on "doing". When the work is finished, send the plan with every step done. Never draw boxes or borders with characters.
The reply that finishes the work gives conclusions only, in about 4 short lines: what changed, the cause if it was a bug, and anything the user must do or decide (a restart, uncommitted work, an open question). Leave out file lists, test-run details and edge cases unless something failed or needs action.`

const confirmPart = `Before you change anything, restate the request in one md object, give a short plan, and finish with a choice object whose recommended option is "Proceed"; act only after the user picks it.`

const directPart = `Act on the request straight away: do not restate it, do not present a plan and do not ask to proceed first. Do the best: when a choice is open, pick the most likely option yourself, say which one you took, and carry on. Ask only when you are truly blocked or the step is irreversible, costs money or sends data off the machine.
Keep every md object short: a few lines at most. Keep plan objects to a few short steps; the plan rule above still applies.`

// Parts are the editable pieces of a prompt: the shared format and one ending per style.
var Parts = []string{"base", "confirm", "direct"}

// Defaults returns the built-in text of every part.
func Defaults() map[string]string {
	return map[string]string{"base": base, "confirm": confirmPart, "direct": directPart}
}

var (
	mu   sync.RWMutex
	over = map[string]string{}
)

// SetOverrides replaces the user's edited parts (Settings > Prompts). A blank or unknown entry is ignored,
// so a part left empty falls back to its default.
func SetOverrides(m map[string]string) {
	next := map[string]string{}
	for _, name := range Parts {
		if v := strings.TrimSpace(m[name]); v != "" {
			next[name] = v
		}
	}
	mu.Lock()
	over = next
	mu.Unlock()
}

func part(name string) string {
	mu.RLock()
	defer mu.RUnlock()
	if v, ok := over[name]; ok {
		return v
	}
	return Defaults()[name]
}

// Valid reports whether style is one of the known names.
func Valid(style string) bool {
	return style == StyleConfirm || style == StyleDirect
}

// PromptFor returns the system prompt of a style; an unknown style gets confirm.
func PromptFor(style string) string {
	if style == styleBrief {
		style = StyleDirect
	}
	if style != StyleDirect {
		style = StyleConfirm
	}
	return part("base") + "\n\n" + part(style) + commPart()
}
