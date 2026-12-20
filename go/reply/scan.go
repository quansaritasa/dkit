package reply

import (
	"encoding/json"
	"errors"
	"io"
	"regexp"
	"strings"
)

// found says what object makes of the text at a '{'.
type found int

const (
	notObject found = iota // not JSON: the '{' is prose
	block                  // a whole known block
	other                  // whole JSON but not a block (unknown or missing "t"): prose, skipped as one piece
	open                   // looks like a block still being written
)

// blockStart is how a block object opens: `{"t"` with any spacing.
var blockStart = regexp.MustCompile(`^\{\s*"t"`)

// scan splits text into blocks and prose by the braces, wherever they sit: the agent may glue
// blocks to prose, put several on one line, or pretty-print one over several lines. While the
// answer still streams (final false), an unfinished block at the end is held back.
func scan(text string, final bool) []Block {
	var out []Block
	prose := func(s string) {
		if s = strings.TrimSpace(s); s != "" {
			out = append(out, Block{T: "md", Text: s})
		}
	}
	start, i := 0, 0
	for {
		j := strings.IndexByte(text[i:], '{')
		if j < 0 {
			break
		}
		j += i
		b, n, kind := object(text[j:])
		switch {
		case kind == block:
			prose(text[start:j])
			out = append(out, b)
			start, i = j+n, j+n
		case kind == other:
			i = j + n
		case kind == open && !final:
			prose(text[start:j])
			return out
		default:
			i = j + 1
		}
	}
	prose(text[start:])
	return out
}

// object reads the JSON object s starts with and returns how many bytes it used.
func object(s string) (Block, int, found) {
	// The rest of the line as one object first: line() repairs bracket slips.
	eol := strings.IndexByte(s, '\n')
	if eol < 0 {
		eol = len(s)
	}
	if b, ok := line(s[:eol]); ok {
		return b, eol, block
	}
	dec := json.NewDecoder(strings.NewReader(s))
	var raw json.RawMessage
	err := dec.Decode(&raw)
	switch {
	case err == nil:
		n := int(dec.InputOffset())
		if b, ok := line(string(raw)); ok {
			return b, n, block
		}
		return Block{}, n, other
	case errors.Is(err, io.ErrUnexpectedEOF) || errors.Is(err, io.EOF):
		// Hold back what may be a block mid-write: one that opens like a block, or a '{' on the
		// last line (the `"t"` may not have arrived yet).
		if blockStart.MatchString(s) || !strings.Contains(s, "\n") {
			return Block{}, 0, open
		}
	}
	return Block{}, 0, notObject
}
