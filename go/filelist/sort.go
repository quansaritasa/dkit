package filelist

import (
	"sort"
	"strings"
	"unicode"
	"unicode/utf8"
)

// Entry is one file: times are Unix ms, Btime 0 when the OS has no creation time.
type Entry struct {
	Path  string `json:"path"`
	Name  string `json:"name"`
	Size  int64  `json:"size"`
	Mtime int64  `json:"mtime"`
	Btime int64  `json:"btime"`
}

// SortModes are the eight '<field>-<dir>' modes.
var SortModes = []string{
	"name-asc", "name-desc", "mtime-asc", "mtime-desc",
	"btime-asc", "btime-desc", "size-asc", "size-desc",
}

// ValidSort reports whether m is one of SortModes.
func ValidSort(m string) bool {
	for _, s := range SortModes {
		if s == m {
			return true
		}
	}
	return false
}

func sortParts(mode string) (field string, sign int) {
	i := strings.LastIndexByte(mode, '-')
	if mode == "" || i < 0 {
		return "name", 1
	}
	field, sign = mode[:i], 1
	if mode[i+1:] == "desc" {
		sign = -1
	}
	return
}

// NaturalCmp compares names case-insensitively with digit runs as numbers.
// It walks both strings in place, so a sort allocates nothing per comparison.
func NaturalCmp(a, b string) int {
	i, j := 0, 0
	for i < len(a) && j < len(b) {
		ra, wa := utf8.DecodeRuneInString(a[i:])
		rb, wb := utf8.DecodeRuneInString(b[j:])
		if unicode.IsDigit(ra) && unicode.IsDigit(rb) {
			si, sj := i, j
			i, j = digitEnd(a, i), digitEnd(b, j)
			na, nb := strings.TrimLeft(a[si:i], "0"), strings.TrimLeft(b[sj:j], "0")
			if len(na) != len(nb) {
				return cmpInt(int64(len(na)), int64(len(nb)))
			}
			if c := strings.Compare(na, nb); c != 0 {
				return c
			}
			continue
		}
		if ra, rb = unicode.ToLower(ra), unicode.ToLower(rb); ra != rb {
			return cmpInt(int64(ra), int64(rb))
		}
		i, j = i+wa, j+wb
	}
	return cmpInt(int64(len(a)-i), int64(len(b)-j))
}

// digitEnd is the index just past the digit run that starts at s[i].
func digitEnd(s string, i int) int {
	for i < len(s) {
		r, w := utf8.DecodeRuneInString(s[i:])
		if !unicode.IsDigit(r) {
			break
		}
		i += w
	}
	return i
}

func cmpInt(a, b int64) int {
	switch {
	case a < b:
		return -1
	case a > b:
		return 1
	}
	return 0
}

func fileTime(e Entry, field string) int64 {
	if field == "btime" {
		if e.Btime != 0 {
			return e.Btime
		}
	}
	return e.Mtime
}

// Compare orders two entries under a sort mode; name breaks every tie.
func Compare(a, b Entry, mode string) int {
	field, sign := sortParts(mode)
	switch field {
	case "size":
		if a.Size != b.Size {
			return cmpInt(a.Size, b.Size) * sign
		}
		return NaturalCmp(a.Name, b.Name)
	case "mtime", "btime":
		ta, tb := fileTime(a, field), fileTime(b, field)
		if ta != tb {
			return cmpInt(ta, tb) * sign
		}
		return NaturalCmp(a.Name, b.Name)
	}
	return NaturalCmp(a.Name, b.Name) * sign
}

// SortEntries sorts in place, stable.
func SortEntries(es []Entry, mode string) {
	sort.SliceStable(es, func(i, j int) bool { return Compare(es[i], es[j], mode) < 0 })
}
