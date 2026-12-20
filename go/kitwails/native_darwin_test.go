//go:build darwin

package kitwails

import (
	"bytes"
	"fmt"
	"image"
	"image/color"
	"image/png"
	"os"
	"path/filepath"
	"reflect"
	"testing"
	"time"
)

func testPB(t *testing.T) string {
	name := fmt.Sprintf("dkit.test.%d.%d", os.Getpid(), time.Now().UnixNano())
	t.Cleanup(func() { pbRelease(name) })
	return name
}

func TestDarwinClipboardFiles(t *testing.T) {
	pb := testPB(t)
	d := t.TempDir()
	a, b := filepath.Join(d, "a.txt"), filepath.Join(d, "with space.txt")
	for _, p := range []string{a, b} {
		if err := os.WriteFile(p, []byte("x"), 0o600); err != nil {
			t.Fatal(err)
		}
	}
	if err := pbWriteFiles(pb, []string{a, b}); err != nil {
		t.Fatal(err)
	}
	got, err := pbReadFiles(pb)
	if err != nil {
		t.Fatal(err)
	}
	want := []string{a, b}
	if r, e := filepath.EvalSymlinks(d); e == nil && r != d { // /var -> /private/var
		want = []string{filepath.Join(r, "a.txt"), filepath.Join(r, "with space.txt")}
	}
	if !reflect.DeepEqual(got, want) && !reflect.DeepEqual(got, []string{a, b}) {
		t.Fatalf("got %v want %v", got, want)
	}
}

func TestDarwinClipboardImage(t *testing.T) {
	pb := testPB(t)
	im := image.NewRGBA(image.Rect(0, 0, 4, 4))
	im.Set(1, 1, color.RGBA{255, 0, 0, 255})
	var buf bytes.Buffer
	if err := png.Encode(&buf, im); err != nil {
		t.Fatal(err)
	}
	if err := pbWriteImage(pb, buf.Bytes()); err != nil {
		t.Fatal(err)
	}
	if got := pbReadPNG(pb); !bytes.Equal(got, buf.Bytes()) {
		t.Fatalf("png bytes differ: %d vs %d", len(got), buf.Len())
	}
	if err := pbWriteImage(pb, []byte("not an image")); err == nil {
		t.Fatal("want decode error")
	}
}
