package reply

import (
	"reflect"
	"strings"
	"testing"
)

func TestScanMixed(t *testing.T) {
	md := func(s string) Block { return Block{T: "md", Text: s} }
	cases := []struct {
		name, in string
		want     []Block
	}{
		{"prose then block", `Done. {"t":"end","status":"done"}`, []Block{md("Done."), {T: "end", Status: "done"}}},
		{"no block", "just prose", []Block{md("just prose")}},
		{"unknown type stays prose", `see {"t":"zzz"}`, []Block{md(`see {"t":"zzz"}`)}},
		{"JSON with no t stays prose", `cfg {"a":{"t":"md","text":"x"}} end`, []Block{md(`cfg {"a":{"t":"md","text":"x"}} end`)}},
		{"code braces stay prose", "func f() {\n\treturn\n}", []Block{md("func f() {\n\treturn\n}")}},
		{"quoted first, real one later", `use {"t":"zzz"} then {"t":"end"}`, []Block{md(`use {"t":"zzz"} then`), {T: "end"}}},
		{"slip in the object is repaired", `x {"t":"table","cols":["A"],"rows":[["1"]}`, []Block{md("x"), {T: "table", Cols: []string{"A"}, Rows: [][]string{{"1"}}}}},
		{"quotes inside the text value", `x {"t":"md","text":"say \"hi\" {\"t\":\"end\"}"}`, []Block{md("x"), md(`say "hi" {"t":"end"}`)}},
		{"blocks then prose", `{"t":"end"}{"t":"md","text":"a"}after`, []Block{{T: "end"}, md("a"), md("after")}},
		{"spaces and t not first", `a { "text": "b", "t": "md" } c`, []Block{md("a"), md("b"), md("c")}},
		{"pretty-printed over lines", "a\n{\n  \"t\": \"plan\",\n  \"steps\": [{\"text\": \"x\"}]\n}\nb",
			[]Block{md("a"), {T: "plan", Steps: []PlanStep{{Text: "x"}}}, md("b")}},
	}
	for _, c := range cases {
		if got := scan(c.in, true); !reflect.DeepEqual(got, c.want) {
			t.Errorf("%s: got %+v want %+v", c.name, got, c.want)
		}
	}
}

// While streaming, an unfinished block at the end is held back, and only that.
func TestScanHoldsOpenTail(t *testing.T) {
	cases := []struct {
		in   string
		want []Block
	}{
		{`note {"t":"md","te`, []Block{{T: "md", Text: "note"}}},
		{`note {"t`, []Block{{T: "md", Text: "note"}}},
		{`note {`, []Block{{T: "md", Text: "note"}}},
		{"a\n{\n  \"t\": \"md\",", []Block{{T: "md", Text: "a"}}},
		{"x { y\nmore", []Block{{T: "md", Text: "x { y\nmore"}}},
	}
	for _, c := range cases {
		if got := scan(c.in, false); !reflect.DeepEqual(got, c.want) {
			t.Errorf("%q: got %+v want %+v", c.in, got, c.want)
		}
	}
}

// The screenshot case: a plan, an md block and the next note all glued onto one line.
func TestParseGluedObjectsThenProse(t *testing.T) {
	in := `{"t":"header","text":"h"}` + "\n" +
		`{"t":"plan","steps":[{"text":"a","status":"doing"}]}{"t":"md","text":"Mapped it."}Now writing.`
	want := []Block{{T: "header", Text: "h"}, {T: "plan", Steps: []PlanStep{{Text: "a", Status: "doing"}}},
		{T: "md", Text: "Mapped it."}, {T: "md", Text: "Now writing."}}
	if got := Parse(in, true); !reflect.DeepEqual(got, want) {
		t.Errorf("got %+v want %+v", got, want)
	}
	// while the second object streams in, the plan shows and no raw object text does
	for n := len(`{"t":"header","text":"h"}`) + 1; n <= len(in); n++ {
		for _, b := range Parse(in[:n], false) {
			if b.T == "md" && strings.Contains(b.Text, `{"t":`) {
				t.Fatalf("prefix %d shows raw object text: %q", n, b.Text)
			}
		}
	}
}

// The reported case: a note written before a tool call, then the final answer, arrive with no
// newline between them.
func TestParseGluedAcrossToolCall(t *testing.T) {
	in := `Task ids are 103 and 104. The queue holds only these two, and merge is "never".` +
		`{"t":"header","model":"m","repo":"dcoder","skill":"manual","text":"Added 2 jobs"}` + "\n" +
		`{"t":"md","text":"Both are queued."}` + "\n" +
		`{"t":"choice","text":"Run?","options":[{"label":"Yes","value":"y"},{"label":"No","value":"No"}]}` + "\n" +
		`{"t":"end","status":"blocked"}`
	want := []Block{
		{T: "md", Text: `Task ids are 103 and 104. The queue holds only these two, and merge is "never".`},
		{T: "header", Model: "m", Repo: "dcoder", Skill: "manual", Text: "Added 2 jobs"},
		{T: "md", Text: "Both are queued."},
		{T: "choice", Text: "Run?", Options: []Option{{Label: "Yes", Value: "y"}, {Label: "No", Value: "No"}}},
		{T: "end", Status: "blocked"},
	}
	if got := Parse(in, true); !reflect.DeepEqual(got, want) {
		t.Errorf("got %+v want %+v", got, want)
	}
}

func TestParseGluedKeepsMultilineProse(t *testing.T) {
	in := "first line\nsecond line " + `{"t":"end"}` + "\nafter"
	want := []Block{{T: "md", Text: "first line\nsecond line"}, {T: "end"}, {T: "md", Text: "after"}}
	if got := Parse(in, true); !reflect.DeepEqual(got, want) {
		t.Errorf("got %+v want %+v", got, want)
	}
}

func TestParseGluedTwiceInOneAnswer(t *testing.T) {
	in := `one {"t":"md","text":"a"}` + "\n" + `two {"t":"end"}`
	want := []Block{{T: "md", Text: "one"}, {T: "md", Text: "a"}, {T: "md", Text: "two"}, {T: "end"}}
	if got := Parse(in, true); !reflect.DeepEqual(got, want) {
		t.Errorf("got %+v want %+v", got, want)
	}
}

// Streaming: at every prefix the page may draw, no raw object text shows in a block, the prose
// never shrinks, and the finished answer matches the one-shot parse.
func TestParseGluedWhileStreaming(t *testing.T) {
	in := "note one. " + `{"t":"header","model":"m"}` + "\n" + `{"t":"md","text":"body"}` + "\n" + `{"t":"end"}`
	want := Parse(in, true)
	for n := 1; n <= len(in); n++ {
		got := Parse(in[:n], n == len(in))
		for _, b := range got {
			if b.T == "md" && strings.Contains(b.Text, `{"t":`) {
				t.Fatalf("prefix %d shows raw object text: %q", n, b.Text)
			}
		}
	}
	if got := Parse(in, false); !reflect.DeepEqual(got, want) {
		t.Errorf("complete text, not final: got %+v want %+v", got, want)
	}
}

// The owner's sample, verbatim: plan, md, bare note and md glued onto one line.
func TestParseOwnerSample(t *testing.T) {
	in := `{"t":"plan","steps":[{"text":"Read north-star and the arcade popup code","status":"doing"},{"text":"Skin the popup window (geo etc.)","status":"todo"},{"text":"Resize, close, min/max toggle","status":"todo"},{"text":"Opacity setting inside the popup","status":"todo"},{"text":"Save and resume the game state","status":"todo"},{"text":"Make play more interesting","status":"todo"},{"text":"Tests, build, log decisions","status":"todo"}]}{"t":"md","text":"Mapped it out: the popup is darcade's panel, so most of the work goes there (window chrome, saves, stats), plus a small dcoder wiring change. Starting the darcade changes now."}Now writing the darcade modules. First the stored state helpers.{"t":"md","text":"Styles and templates are in; now writing the window behaviour (drag, resize, min/max, opacity) for darcade."}`
	got := Parse(in, true)
	kinds := []string{}
	for _, b := range got {
		kinds = append(kinds, b.T)
	}
	if !reflect.DeepEqual(kinds, []string{"plan", "md", "md", "md"}) {
		t.Fatalf("blocks %v", kinds)
	}
	if len(got[0].Steps) != 7 || got[0].Steps[0].Status != "doing" || got[0].Steps[6].Text != "Tests, build, log decisions" {
		t.Errorf("plan %+v", got[0].Steps)
	}
	if got[2].Text != "Now writing the darcade modules. First the stored state helpers." {
		t.Errorf("bare note %q", got[2].Text)
	}
	if !strings.HasPrefix(got[1].Text, "Mapped it out:") || !strings.HasPrefix(got[3].Text, "Styles and templates are in;") {
		t.Errorf("md blocks %q / %q", got[1].Text, got[3].Text)
	}
}
