package kitwails

import (
	"reflect"
	"testing"
)

func TestPFrom(t *testing.T) {
	got, err := buildPFrom([]string{`C:\a b`, `D:\é`})
	if err != nil {
		t.Fatal(err)
	}
	want := []uint16{'C', ':', '\\', 'a', ' ', 'b', 0, 'D', ':', '\\', 0xe9, 0, 0}
	if !reflect.DeepEqual(got, want) {
		t.Fatalf("got %v", got)
	}
	for _, bad := range [][]string{nil, {""}, {"a\x00b"}} {
		if _, err := buildPFrom(bad); err == nil {
			t.Errorf("%q: want error", bad)
		}
	}
}
