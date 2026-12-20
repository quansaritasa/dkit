package reply

import (
	"slices"
	"strings"
)

// Wait names what a finished reply asks of the owner: "choice" (a choice block closes it), "plan" (a Plan
// only task laid out a plan with steps still open), "clarify" (it ends on a question or says it is blocked),
// or "" when it is simply done. A closing end block of done or partial means the agent is not asking
// anything. A question only counts in a reply that followed the block format, so plain prose (a /compact
// summary, an automation's output) is never mistaken for one.
func Wait(text string, planOnly bool) string {
	blocks := Parse(text, true)
	lastChoice, lastEnd, openPlan, formatted := -1, -1, false, false
	for i, b := range blocks {
		formatted = formatted || b.T != "md"
		switch b.T {
		case "choice":
			lastChoice = i
		case "end":
			lastEnd = i
		case "plan":
			openPlan = slices.ContainsFunc(b.Steps, func(s PlanStep) bool { return s.Status != "done" })
		}
	}
	switch {
	case lastChoice > lastEnd:
		return "choice"
	case planOnly && openPlan:
		return "plan"
	case lastEnd >= 0 && blocks[lastEnd].Status == "blocked":
		return "clarify"
	case lastEnd >= 0:
		return ""
	}
	for i := len(blocks) - 1; formatted && i >= 0; i-- {
		if blocks[i].T == "md" {
			return clarify(blocks[i].Text)
		}
	}
	return ""
}

// clarify is "clarify" when the last paragraph of prose is a question.
func clarify(md string) string {
	md = strings.TrimRight(md, " \t\r\n*_`")
	if strings.HasSuffix(md, "?") {
		return "clarify"
	}
	return ""
}
