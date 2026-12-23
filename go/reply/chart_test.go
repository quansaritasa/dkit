package reply

import (
	"reflect"
	"strings"
	"testing"
)

func TestChart(t *testing.T) {
	in := `{"t":"chart","text":"Next?","x":"Risk","y":"Value","points":[{"label":"a. Commit","x":2,"y":6,"value":"Commit it","pick":true},{"label":"b. Tune","x":2.5,"y":8,"note":"look first"}]}`
	got := Parse(in, true)
	want := []Block{{T: "chart", Text: "Next?", X: "Risk", Y: "Value", Points: []Point{
		{Label: "a. Commit", X: 2, Y: 6, Value: "Commit it", Pick: true}, {Label: "b. Tune", X: 2.5, Y: 8, Note: "look first"}}}}
	if !reflect.DeepEqual(got, want) {
		t.Fatalf("Parse = %+v", got)
	}
	if p := Plain(got); p != "**Next?**\n| Point | Risk | Value |\n|---|---|---|\n| a. Commit | 2 | 6 |\n| b. Tune | 2.5 | 8 |" {
		t.Fatalf("Plain = %q", p)
	}
	if s := PromptFor(StyleDirect); !strings.Contains(s, `{"t":"chart"`) || !strings.Contains(s, "Never draw a chart with characters") {
		t.Fatal("the chat format must describe the chart object")
	}
	if strings.Contains(Worker(), `"chart"`) {
		t.Fatal("a headless worker has nobody to click a chart")
	}
}

func TestChartPickedPointMovesFirst(t *testing.T) {
	b := Parse(`{"t":"chart","points":[{"label":"a. Leave"},{"label":"b. Commit","pick":true},{"label":"c. Stash"}]}`, true)
	if len(b) != 1 {
		t.Fatalf("parse: %v", b)
	}
	got := []string{}
	for _, p := range b[0].Points {
		got = append(got, p.Label)
	}
	if strings.Join(got, ",") != "b. Commit,a. Leave,c. Stash" {
		t.Fatalf("order %v", got)
	}
}
