package reply

// Object lines shared by the chat format (base) and the worker format, so both describe a block the same way.
const (
	objMD    = `{"t":"md","text":"<Markdown prose, bullets and inline code; use \n for line breaks>"}` + "\n"
	objTable = `{"t":"table","cols":["A","B"],"rows":[["1","2"]]}` + "\n"
	objCode  = `{"t":"code","lang":"go","text":"<code>"}` + "\n"
	objEnd   = `{"t":"end","status":"done|partial|blocked"}` + "\n"
)

// worker is the format for a headless run: a page draws its final message, but nobody answers it,
// so it has no header, choice or plan. Parse reads it like any chat reply.
const worker = `Format your final message as JSON Lines: one complete JSON object per line, no code fence around them, no text outside them. This overrides every other instruction about final-message format, headers, boxes or closing markers.
Objects:
` + objMD + objTable + objCode + objEnd + `Finish with one end object: done when the work is finished, partial when some is left, blocked when you need a human. No header and no choice object: nobody answers this message. Prefer table over a Markdown table. Never draw boxes or borders with characters.`

// Worker returns the final-message format for a headless agent run whose output a page draws with Parse.
func Worker() string { return worker }
