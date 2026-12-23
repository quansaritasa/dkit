// Package reply turns the agent's answer into typed blocks the page can draw itself.
// The agent is asked for one JSON object per line (see PromptFor), but Parse finds block objects
// by their braces wherever they sit (see scan); all text outside them is Markdown prose, so an
// answer that ignores or bends the format never loses text.
package reply

import (
	"encoding/json"
	"fmt"
	"sort"
	"strings"
)

// Option is one answer a choice block offers: Key is kept for old answers but the page ignores it (it keys options a, b, c),
// Value is what gets sent as the next message.
type Option struct {
	Key   string `json:"key,omitempty"`
	Label string `json:"label"`
	Value string `json:"value,omitempty"`
	Pick  bool   `json:"pick,omitempty"` // the recommended answer; Parse moves it first, as it does a chart's picked point
}

// PlanStep is one line of a plan block; Status is todo, doing or done.
type PlanStep struct {
	Text   string `json:"text"`
	Status string `json:"status,omitempty"`
}

// Block is one drawn piece of an answer. T picks which fields matter:
// header (Model, Repo, Skill, Task, Text), md (Text), table (Cols, Rows), code (Lang, Text),
// choice (Text, Options), plan (Steps), chart (Text, X, Y, Max, Points), end (Status).
type Block struct {
	T       string     `json:"t"`
	Text    string     `json:"text,omitempty"`
	Model   string     `json:"model,omitempty"`
	Repo    string     `json:"repo,omitempty"`
	Skill   string     `json:"skill,omitempty"`
	Task    string     `json:"task,omitempty"`
	Lang    string     `json:"lang,omitempty"`
	Cols    []string   `json:"cols,omitempty"`
	Rows    [][]string `json:"rows,omitempty"`
	Status  string     `json:"status,omitempty"`
	Options []Option   `json:"options,omitempty"`
	Steps   []PlanStep `json:"steps,omitempty"`
	Stale   bool       `json:"stale,omitempty"`  // plan only: a later reply came and this plan still has unfinished steps
	X       string     `json:"x,omitempty"`      // chart only: the x measure's name
	Y       string     `json:"y,omitempty"`      // chart only: the y measure's name
	Max     float64    `json:"max,omitempty"`    // chart only: both axes run 0..Max; 0 means ChartMax
	Points  []Point    `json:"points,omitempty"` // chart only
}

var known = map[string]bool{"header": true, "md": true, "table": true, "code": true, "choice": true, "plan": true, "chart": true, "end": true}

// Parse splits text into blocks. While the answer still streams (final false) an unfinished block
// object at the end is held back until it completes.
func Parse(text string, final bool) []Block {
	return latestPlan(scan(text, final))
}

// latestPlan keeps one plan block: the agent re-sends the whole plan to update it, so the newest
// one wins, drawn where the first appeared.
func latestPlan(in []Block) []Block {
	first, last := -1, -1
	for i, b := range in {
		if b.T == "plan" {
			if first < 0 {
				first = i
			}
			last = i
		}
	}
	if first == last {
		return in
	}
	out := make([]Block, 0, len(in))
	for i, b := range in {
		switch {
		case i == first:
			out = append(out, in[last])
		case b.T != "plan":
			out = append(out, b)
		}
	}
	return out
}

func line(s string) (Block, bool) {
	s = strings.TrimSpace(s)
	var b Block
	if !strings.HasPrefix(s, "{") {
		return Block{}, false
	}
	if json.Unmarshal([]byte(s), &b) != nil {
		fixed, ok := repair(s)
		if !ok || json.Unmarshal([]byte(fixed), &b) != nil {
			return Block{}, false
		}
	}
	if !known[b.T] {
		return Block{}, false
	}
	sort.SliceStable(b.Options, func(i, j int) bool { return b.Options[i].Pick && !b.Options[j].Pick })
	sort.SliceStable(b.Points, func(i, j int) bool { return b.Points[i].Pick && !b.Points[j].Pick }) // same order as the choice, so point colours match its keys
	return b, true
}

// PlainText is a whole answer that is wanted as bare text (a cleaned-up dictation, a commit message): the block
// format the turn's reply style asks for is read and its chrome dropped. An answer with no content blocks comes back trimmed as is.
// A code block gives its bare text, not a fenced one, so the text is never wrapped in ``` and a language word.
func PlainText(raw string) string {
	var parts []string
	for _, b := range Parse(raw, true) {
		if b.T == "code" {
			parts = append(parts, b.Text)
		} else {
			parts = append(parts, Plain([]Block{b}))
		}
	}
	if s := strings.TrimSpace(strings.Join(parts, "\n\n")); s != "" {
		return s
	}
	return strings.TrimSpace(raw)
}

// Plain is the answer as Markdown, for the copy button; the header and end marker are chrome, not content.
func Plain(blocks []Block) string {
	var parts []string
	for _, b := range blocks {
		switch b.T {
		case "md":
			parts = append(parts, b.Text)
		case "code":
			parts = append(parts, "```"+b.Lang+"\n"+b.Text+"\n```")
		case "table":
			parts = append(parts, table(b))
		case "choice":
			parts = append(parts, choice(b))
		case "chart":
			parts = append(parts, chart(b))
		}
	}
	return strings.Join(parts, "\n\n")
}

func table(b Block) string {
	row := func(c []string) string { return "| " + strings.Join(c, " | ") + " |" }
	lines := []string{row(b.Cols), strings.Repeat("|---", len(b.Cols)) + "|"}
	for _, r := range b.Rows {
		lines = append(lines, row(r))
	}
	return strings.Join(lines, "\n")
}

func choice(b Block) string {
	lines := []string{b.Text}
	for i, o := range b.Options {
		lines = append(lines, fmt.Sprintf("%d. %s", i+1, o.Label))
	}
	return strings.Join(lines, "\n")
}
