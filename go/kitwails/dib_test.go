package kitwails

import (
	"bytes"
	"image"
	"image/color"
	"image/png"
	"testing"
)

func TestDIBBottomUpBGRA(t *testing.T) {
	im := image.NewNRGBA(image.Rect(0, 0, 2, 2))
	im.Set(0, 0, color.NRGBA{1, 2, 3, 255}) // top-left
	im.Set(0, 1, color.NRGBA{9, 8, 7, 255}) // bottom-left
	var buf bytes.Buffer
	if err := png.Encode(&buf, im); err != nil {
		t.Fatal(err)
	}
	d, err := pngToDIB(buf.Bytes())
	if err != nil || len(d) != 40+16 {
		t.Fatalf("len %d err %v", len(d), err)
	}
	if !bytes.Equal(d[40:44], []byte{7, 8, 9, 255}) || !bytes.Equal(d[48:52], []byte{3, 2, 1, 255}) {
		t.Fatalf("pixels %v", d[40:])
	}
	if _, err := pngToDIB([]byte("junk")); err == nil {
		t.Fatal("want error")
	}
}
