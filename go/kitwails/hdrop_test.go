package kitwails

import (
	"reflect"
	"testing"
)

func TestHDropRoundTrip(t *testing.T) {
	in := []string{`C:\Users\a b\file.txt`, `D:\日本語\é.png`, `E:\x`}
	got, err := decodeHDrop(encodeHDrop(in))
	if err != nil || !reflect.DeepEqual(got, in) {
		t.Fatalf("got %v, %v", got, err)
	}
}

func TestHDropHeader(t *testing.T) {
	b := encodeHDrop([]string{"a"})
	want := []byte{20, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 'a', 0, 0, 0, 0, 0}
	if !reflect.DeepEqual(b, want) {
		t.Fatalf("got %v", b)
	}
}

func TestHDropBad(t *testing.T) {
	good := encodeHDrop([]string{"abc"})
	ansi := append([]byte{}, good...)
	ansi[16] = 0
	badOff := append([]byte{}, good...)
	badOff[0] = 200
	for name, in := range map[string][]byte{
		"nil": nil, "short header": good[:10], "ansi": ansi, "offset": badOff,
		"unterminated": good[:len(good)-2], "garbage": {1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21},
	} {
		if _, err := decodeHDrop(in); err == nil {
			t.Errorf("%s: want error", name)
		}
	}
}
