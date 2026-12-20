package reply

import "strings"

// repair fixes the bracket slips models make on a finished JSON line: a closer that skips an
// open bracket (`[["a"]}` instead of `[["a"]]}`) gets the missing closers put back, and a stray
// closer with nothing open is dropped. A line that ends with brackets still open is left alone,
// so a half-streamed line is never mistaken for a whole one. A table whose rows follow cols with
// no key gets its "rows" key back first (see addRows).
func repair(s string) (string, bool) {
	s = addRows(s)
	var out []byte
	var stack []byte
	inStr, esc := false, false
	for i := 0; i < len(s); i++ {
		c := s[i]
		if inStr {
			switch {
			case esc:
				esc = false
			case c == '\\':
				esc = true
			case c == '"':
				inStr = false
			}
			out = append(out, c)
			continue
		}
		switch c {
		case '"':
			inStr = true
		case '{':
			stack = append(stack, '}')
		case '[':
			stack = append(stack, ']')
		case '}', ']':
			if !contains(stack, c) {
				continue // stray closer
			}
			for stack[len(stack)-1] != c {
				out = append(out, stack[len(stack)-1])
				stack = stack[:len(stack)-1]
			}
			stack = stack[:len(stack)-1]
		}
		out = append(out, c)
	}
	if inStr || len(stack) > 0 {
		return s, false
	}
	return string(out), true
}

func contains(stack []byte, c byte) bool {
	for _, b := range stack {
		if b == c {
			return true
		}
	}
	return false
}

// addRows puts back the "rows":[ a model drops from a table line, as in
// `{"t":"table","cols":["A"],["1"],["2"]]}`: rows that follow the cols array with no key.
// Only that exact slip is touched; the bracket pass in repair balances the closers after.
func addRows(s string) string {
	const key = `"cols":[`
	i := strings.Index(s, key)
	if i < 0 || !strings.HasPrefix(s, `{"t":"table"`) || strings.Contains(s, `"rows":`) {
		return s
	}
	end := closer(s, i+len(key)-1)
	if end < 0 {
		return s
	}
	rest := strings.TrimLeft(s[end+1:], " ")
	if !strings.HasPrefix(rest, ",") || !strings.HasPrefix(strings.TrimLeft(rest[1:], " "), "[") {
		return s
	}
	return s[:end+1] + `,"rows":[` + strings.TrimLeft(rest[1:], " ")
}

// closer is the index of the bracket that closes the one opened at s[open], skipping strings; -1 if none.
func closer(s string, open int) int {
	depth, inStr, esc := 0, false, false
	for i := open; i < len(s); i++ {
		c := s[i]
		switch {
		case inStr && esc:
			esc = false
		case inStr && c == '\\':
			esc = true
		case c == '"':
			inStr = !inStr
		case inStr:
		case c == '[':
			depth++
		case c == ']':
			if depth--; depth == 0 {
				return i
			}
		}
	}
	return -1
}
