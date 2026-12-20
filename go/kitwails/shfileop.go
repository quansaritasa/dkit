package kitwails

import (
	"errors"
	"strings"
	"unicode/utf16"
)

// buildPFrom builds the SHFILEOPSTRUCT pFrom list: UTF-16, each path NUL-terminated, a final extra NUL.
func buildPFrom(paths []string) ([]uint16, error) {
	if len(paths) == 0 {
		return nil, errors.New("no paths")
	}
	var out []uint16
	for _, p := range paths {
		if p == "" || strings.ContainsRune(p, 0) {
			return nil, errors.New("invalid path in list: empty or contains NUL")
		}
		out = append(out, utf16.Encode([]rune(p))...)
		out = append(out, 0)
	}
	return append(out, 0), nil
}
