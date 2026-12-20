package reply

import (
	"reflect"
	"strings"
	"testing"
)

func TestParse(t *testing.T) {
	hd := `{"t":"header","model":"Opus","skill":"manual","text":"Fixing."}`
	cases := []struct {
		name, in string
		final    bool
		want     []Block
	}{
		{"plain markdown stays one block", "hello\n\n- a", true, []Block{{T: "md", Text: "hello\n\n- a"}}},
		{"blocks in order", hd + "\n{\"t\":\"md\",\"text\":\"x\"}\n{\"t\":\"end\",\"status\":\"done\"}", true,
			[]Block{{T: "header", Model: "Opus", Skill: "manual", Text: "Fixing."}, {T: "md", Text: "x"}, {T: "end", Status: "done"}}},
		{"half-written last line is held back while streaming", hd + "\n{\"t\":\"md\",\"te", false,
			[]Block{{T: "header", Model: "Opus", Skill: "manual", Text: "Fixing."}}},
		{"half-written last line is prose once final", "{\"t\":\"md\",\"te", true, []Block{{T: "md", Text: "{\"t\":\"md\",\"te"}}},
		{"unknown type is prose", `{"t":"zzz"}`, true, []Block{{T: "md", Text: `{"t":"zzz"}`}}},
		{"prose between blocks", hd + "\nnote\n{\"t\":\"end\"}", true,
			[]Block{{T: "header", Model: "Opus", Skill: "manual", Text: "Fixing."}, {T: "md", Text: "note"}, {T: "end"}}},
		{"choice keeps its options", `{"t":"choice","text":"Go?","options":[{"key":"y","label":"Yes","value":"yes"},{"label":"No"}]}`, true,
			[]Block{{T: "choice", Text: "Go?", Options: []Option{{Key: "y", Label: "Yes", Value: "yes"}, {Label: "No"}}}}},
		{"picked option moves first, rest keep order", `{"t":"choice","options":[{"label":"A"},{"label":"B","pick":true},{"label":"C"}]}`, true,
			[]Block{{T: "choice", Options: []Option{{Label: "B", Pick: true}, {Label: "A"}, {Label: "C"}}}}},
		{"plan keeps its steps", `{"t":"plan","steps":[{"text":"a","status":"doing"},{"text":"b"}]}`, true,
			[]Block{{T: "plan", Steps: []PlanStep{{Text: "a", Status: "doing"}, {Text: "b"}}}}},
		{"newest plan replaces older ones where the first sat", "{\"t\":\"plan\",\"steps\":[{\"text\":\"a\"}]}\nnote\n{\"t\":\"plan\",\"steps\":[{\"text\":\"a\",\"status\":\"done\"}]}", true,
			[]Block{{T: "plan", Steps: []PlanStep{{Text: "a", Status: "done"}}}, {T: "md", Text: "note"}}},
		{"table missing its rows closer still parses", `{"t":"table","cols":["A","B"],"rows":[["1","2"],["3","4"]}`, true,
			[]Block{{T: "table", Cols: []string{"A", "B"}, Rows: [][]string{{"1", "2"}, {"3", "4"}}}}},
		{"table rows with no key get it back", `{"t":"table","cols":["A","B"],["1","**x**"],["3","a [b] \"c\""]]}`, true,
			[]Block{{T: "table", Cols: []string{"A", "B"}, Rows: [][]string{{"1", "**x**"}, {"3", `a [b] "c"`}}}}},
		{"table rows with no key and no extra closer", `{"t":"table","cols":["A"],["1"],["2"]}`, true,
			[]Block{{T: "table", Cols: []string{"A"}, Rows: [][]string{{"1"}, {"2"}}}}},
		{"stray closer is dropped", `{"t":"md","text":"a ] }"}]`, true, []Block{{T: "md", Text: "a ] }"}}},
		{"unclosed table line is held back while streaming", `{"t":"table","cols":["A"],"rows":[["1"]`, false, nil},
		{"empty", "", true, nil},
		{"block glued to prose on one line splits", "Task ids are 103 and 104. " + hd + "\n{\"t\":\"end\"}", true,
			[]Block{{T: "md", Text: "Task ids are 103 and 104."}, {T: "header", Model: "Opus", Skill: "manual", Text: "Fixing."}, {T: "end"}}},
		{"unfinished block after prose is held back while streaming", "note {\"t\":\"md\",\"te", false, []Block{{T: "md", Text: "note"}}},
		{"quoted format in prose stays prose", `write {"t":"zzz"} lines`, true, []Block{{T: "md", Text: `write {"t":"zzz"} lines`}}},
	}
	for _, c := range cases {
		if got := Parse(c.in, c.final); !reflect.DeepEqual(got, c.want) {
			t.Errorf("%s: got %+v want %+v", c.name, got, c.want)
		}
	}
}

func TestPlain(t *testing.T) {
	got := Plain([]Block{{T: "header", Text: "x"}, {T: "md", Text: "hi"}, {T: "code", Lang: "go", Text: "a"},
		{T: "table", Cols: []string{"A", "B"}, Rows: [][]string{{"1", "2"}}},
		{T: "choice", Text: "Go?", Options: []Option{{Label: "Yes"}, {Label: "No"}}}, {T: "end"}})
	want := "hi\n\n```go\na\n```\n\n| A | B |\n|---|---|\n| 1 | 2 |\n\nGo?\n1. Yes\n2. No"
	if got != want {
		t.Errorf("got %q want %q", got, want)
	}
}

func TestPromptFor(t *testing.T) {
	for _, s := range []string{StyleConfirm, StyleDirect, "brief", "bogus", ""} {
		if p := PromptFor(s); !strings.HasPrefix(p, base) {
			t.Errorf("%q: prompt lacks the base format", s)
		}
	}
	if PromptFor("bogus") != PromptFor(StyleConfirm) || PromptFor("") != PromptFor(StyleConfirm) {
		t.Error("unknown style must fall back to confirm")
	}
	if !strings.Contains(PromptFor(StyleConfirm), "Proceed") {
		t.Error("confirm must ask for Proceed")
	}
	for _, s := range []string{StyleDirect, "brief"} {
		if strings.Contains(PromptFor(s), "Proceed") || !strings.Contains(PromptFor(s), "straight away") {
			t.Errorf("%s must act without the Proceed step", s)
		}
	}
	if PromptFor("brief") != PromptFor(StyleDirect) || !strings.Contains(PromptFor(StyleDirect), "Do the best") {
		t.Error("the retired brief style must read as direct, which now says Do the best")
	}
}

func TestOverrides(t *testing.T) {
	t.Cleanup(func() { SetOverrides(nil) })
	SetOverrides(map[string]string{"confirm": " Ask first. ", "direct": "  ", "bogus": "x"})
	if got := PromptFor(StyleConfirm); got != base+"\n\nAsk first." {
		t.Errorf("override not used: %q", got)
	}
	if got := PromptFor(StyleDirect); !strings.Contains(got, "straight away") {
		t.Errorf("a blank override must keep the default: %q", got)
	}
	SetOverrides(map[string]string{"base": "Reply in JSON Lines."})
	if got := PromptFor(StyleDirect); !strings.HasPrefix(got, "Reply in JSON Lines.") {
		t.Errorf("base override not used: %q", got)
	}
}

func TestPlainText(t *testing.T) {
	tests := []struct{ name, raw, want string }{
		{"bare", "  Fix the bug \n", "Fix the bug"},
		{"md", "{\"t\":\"header\",\"text\":\"x\"}\n{\"t\":\"md\",\"text\":\"Hello\"}\n{\"t\":\"end\"}", "Hello"},
		{"code is unfenced", "{\"t\":\"code\",\"lang\":\"text\",\"text\":\"Fix foo\"}\n{\"t\":\"end\"}", "Fix foo"},
		{"only chrome", "{\"t\":\"end\"}", "{\"t\":\"end\"}"},
	}
	for _, tt := range tests {
		if got := PlainText(tt.raw); got != tt.want {
			t.Errorf("%s: got %q want %q", tt.name, got, tt.want)
		}
	}
}

func TestCommStyle(t *testing.T) {
	t.Cleanup(func() { SetComm("") })
	plain := PromptFor(StyleDirect)
	SetComm("military")
	got := PromptFor(StyleDirect)
	if !strings.HasPrefix(got, plain) || !strings.Contains(got, "Military") || !strings.Contains(got, "JSON Lines format") {
		t.Errorf("the style must follow the reply prompt and keep the format: %q", got)
	}
	SetComm("bogus")
	if PromptFor(StyleDirect) != plain {
		t.Error("an unknown id must fall back to the default")
	}
	for _, c := range CommStyles {
		if !ValidComm(c.ID) || c.Label == "" || (c.ID != CommDefault && c.Prompt == "") {
			t.Errorf("style %q is incomplete", c.ID)
		}
	}
}
