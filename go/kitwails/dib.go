package kitwails

import (
	"bytes"
	"encoding/binary"
	"image"
	"image/draw"
	"image/png"
)

// pngToDIB converts PNG bytes to a CF_DIB payload: 40-byte BITMAPINFOHEADER, 32-bit BGRA rows, bottom-up.
func pngToDIB(b []byte) ([]byte, error) {
	src, err := png.Decode(bytes.NewReader(b))
	if err != nil {
		return nil, err
	}
	r := src.Bounds()
	w, h := r.Dx(), r.Dy()
	rgba := image.NewNRGBA(image.Rect(0, 0, w, h))
	draw.Draw(rgba, rgba.Bounds(), src, r.Min, draw.Src)
	out := make([]byte, 40, 40+w*h*4)
	binary.LittleEndian.PutUint32(out[0:], 40)
	binary.LittleEndian.PutUint32(out[4:], uint32(w))
	binary.LittleEndian.PutUint32(out[8:], uint32(h)) // positive = bottom-up
	binary.LittleEndian.PutUint16(out[12:], 1)
	binary.LittleEndian.PutUint16(out[14:], 32)
	binary.LittleEndian.PutUint32(out[20:], uint32(w*h*4))
	for y := h - 1; y >= 0; y-- {
		row := rgba.Pix[y*rgba.Stride : y*rgba.Stride+w*4]
		for x := 0; x < w; x++ {
			p := row[x*4:]
			out = append(out, p[2], p[1], p[0], p[3])
		}
	}
	return out, nil
}
