package kitwails

import (
	"path/filepath"
	"reflect"
	"testing"
)

func TestCleanPaths(t *testing.T) {
	a := filepath.Join(t.TempDir(), "a")
	b := filepath.Join(t.TempDir(), "b")
	cases := []struct {
		name string
		in   []string
		want []string
		err  bool
	}{
		{"nil", nil, nil, true},
		{"empty entry", []string{a, ""}, nil, true},
		{"relative", []string{"x/y"}, nil, true},
		{"one", []string{a}, []string{a}, false},
		{"dedupe+clean", []string{a, b, a + "/../a", a}, []string{a, b}, false},
	}
	for _, c := range cases {
		got, err := cleanPaths(c.in)
		if (err != nil) != c.err || !reflect.DeepEqual(got, c.want) {
			t.Errorf("%s: got %v, %v", c.name, got, err)
		}
	}
}

func TestCheckPNG(t *testing.T) {
	ok := append(append([]byte{}, pngSignature...), 1, 2, 3)
	for name, c := range map[string]struct {
		in  []byte
		err bool
	}{
		"nil": {nil, true}, "short": {pngSignature[:4], true}, "jpeg": {[]byte("\xff\xd8\xff\xe0abcdefgh"), true},
		"sig only": {pngSignature, false}, "ok": {ok, false},
	} {
		if err := checkPNG(c.in); (err != nil) != c.err {
			t.Errorf("%s: err=%v", name, err)
		}
	}
}
