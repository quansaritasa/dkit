package reply

import "testing"

func TestWait(t *testing.T) {
	cases := []struct {
		name, text string
		planOnly   bool
		want       string
	}{
		{"plain done", "Fixed it.", false, ""},
		{"choice", `{"t":"md","text":"x"}` + "\n" + `{"t":"choice","text":"Go?","options":[{"label":"Yes"}]}`, false, "choice"},
		{"choice then end done", `{"t":"choice","text":"Go?","options":[{"label":"Yes"}]}` + "\n" + `{"t":"end","status":"done"}`, false, ""},
		{"end done wins over question", "Anything else?\n" + `{"t":"end","status":"done"}`, false, ""},
		{"end blocked", `{"t":"md","text":"stuck"}` + "\n" + `{"t":"end","status":"blocked"}`, false, "clarify"},
		{"plan only", `{"t":"plan","steps":[{"text":"a"}]}` + "\n" + `{"t":"end","status":"done"}`, true, "plan"},
		{"plan on a normal task", `{"t":"plan","steps":[{"text":"a"}]}` + "\n" + `{"t":"end","status":"done"}`, false, ""},
		{"finished plan on plan only", `{"t":"plan","steps":[{"text":"a","status":"done"}]}` + "\n" + `{"t":"end","status":"done"}`, true, ""},
		{"open plan then end", `{"t":"plan","steps":[{"text":"a","status":"done"},{"text":"b"}]}`, true, "plan"},
		{"plain prose question is not asked", "Summary of the chat so far. Anything else?", false, ""},
		{"formatted question", `{"t":"header","text":"x"}` + "\n" + "Which one?", false, "clarify"},
		{"empty", "", false, ""},
	}
	for _, c := range cases {
		if got := Wait(c.text, c.planOnly); got != c.want {
			t.Errorf("%s: Wait = %q, want %q", c.name, got, c.want)
		}
	}
}
