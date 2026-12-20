package reply

import (
	"strings"
	"testing"
)

func TestMarkStale(t *testing.T) {
	open := Parse(`{"t":"plan","steps":[{"text":"a","status":"done"},{"text":"b","status":"doing"}]}`, true)
	MarkStale(open)
	if !open[0].Stale {
		t.Fatal("a plan with a doing step must be stale")
	}
	done := Parse(`{"t":"plan","steps":[{"text":"a","status":"done"}]}`, true)
	MarkStale(done)
	if done[0].Stale {
		t.Fatal("a finished plan must not be stale")
	}
}

// Every style must keep the plan rule and none may tell the agent to skip plan objects.
func TestPlanRuleInEveryStyle(t *testing.T) {
	for _, st := range []string{StyleConfirm, StyleDirect} {
		p := PromptFor(st)
		if !strings.Contains(p, "background-task or system notification") {
			t.Errorf("%s: plan rule must cover notification turns", st)
		}
		if strings.Contains(p, "Give a plan only when") {
			t.Errorf("%s: a style must not override the plan rule", st)
		}
	}
}
