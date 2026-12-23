package reply

import (
	"fmt"
	"strings"
)

// Point is one dot of a chart block: Label names it, X and Y place it (0..Max on both axes), Note is its one-line
// reason shown on hover, and Value, when set, makes it clickable: clicking sends Value as the next message, like a
// choice option. Pick marks the recommended point.
type Point struct {
	Label string  `json:"label"`
	X     float64 `json:"x"`
	Y     float64 `json:"y"`
	Note  string  `json:"note,omitempty"`
	Value string  `json:"value,omitempty"`
	Pick  bool    `json:"pick,omitempty"`
}

// ChartMax is the axis top when a chart block gives no max.
const ChartMax = 10

// objChart is the chart object line of the chat format: two measures, one dot per choice.
const objChart = `{"t":"chart","text":"<title>","x":"<x measure, which end is better>","y":"<y measure, which end is better>","max":10,"points":[{"label":"a. <choice>","x":2,"y":6,"note":"<one-line reason>","value":"<message sent if clicked>","pick":true}]}` + "\n"

// chartRule says when to send a chart: weighing choices on two measures, beside the choice object, not instead of it.
const chartRule = `When the user asks to compare or weigh options on two measures, send a chart object (one point per option in the same order as the choice options, scores 0 to max, labels matching them, the same value and pick) and a table of the scores with a final Weight column, each choice's weight worked out by one formula of x and y that you state under the table (e.g. weight = 0.6x + 0.4y, the factors set by what matters most for the request), before the choice object. Never draw a chart with characters.`

// chart is a chart block as Markdown: its title and a table of the points.
func chart(b Block) string {
	lines := []string{}
	if b.Text != "" {
		lines = append(lines, "**"+b.Text+"**")
	}
	lines = append(lines, "| Point | "+b.X+" | "+b.Y+" |", "|---|---|---|")
	for _, p := range b.Points {
		lines = append(lines, fmt.Sprintf("| %s | %g | %g |", p.Label, p.X, p.Y))
	}
	return strings.Join(lines, "\n")
}
