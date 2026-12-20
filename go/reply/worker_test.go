package reply

import (
	"strings"
	"testing"
)

func TestWorkerFormat(t *testing.T) {
	w := Worker()
	for _, want := range []string{`{"t":"md"`, `{"t":"table"`, `{"t":"code"`, `{"t":"end"`} {
		if !strings.Contains(w, want) {
			t.Errorf("worker format lacks %s", want)
		}
	}
	for _, not := range []string{`{"t":"header"`, `{"t":"choice"`, `{"t":"plan"`} {
		if strings.Contains(w, not) {
			t.Errorf("worker format offers %s", not)
		}
	}
	if !strings.Contains(base, "{\"t\":\"plan\",\"steps\":[{\"text\":\"<one step, short>\",\"status\":\"todo|doing|done\"}]}\n{\"t\":\"end\",\"status\":\"done|partial|blocked\"}\nStart with one header") {
		t.Error("base lost its object list layout")
	}
}

func TestWorkerReplyParses(t *testing.T) {
	got := Parse("{\"t\":\"md\",\"text\":\"Added the flag.\"}\n{\"t\":\"table\",\"cols\":[\"Check\",\"Result\"],\"rows\":[[\"go test\",\"ok\"]]}\n{\"t\":\"end\",\"status\":\"done\"}", true)
	if len(got) != 3 || got[0].T != "md" || got[1].Rows[0][1] != "ok" || got[2].Status != "done" {
		t.Fatalf("got %+v", got)
	}
}
