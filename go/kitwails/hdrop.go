package kitwails

import (
	"encoding/binary"
	"errors"
	"unicode/utf16"
)

const dropFilesSize = 20 // DROPFILES: pFiles u32, pt (2 x i32), fNC u32, fWide u32

// encodeHDrop builds a CF_HDROP payload: wide DROPFILES header, UTF-16LE paths, NUL-separated, double NUL end.
func encodeHDrop(paths []string) []byte {
	b := make([]byte, dropFilesSize)
	binary.LittleEndian.PutUint32(b[0:], dropFilesSize)
	binary.LittleEndian.PutUint32(b[16:], 1)
	for _, p := range paths {
		for _, u := range utf16.Encode([]rune(p)) {
			b = binary.LittleEndian.AppendUint16(b, u)
		}
		b = binary.LittleEndian.AppendUint16(b, 0)
	}
	return binary.LittleEndian.AppendUint16(b, 0)
}

// decodeHDrop reads a CF_HDROP payload. Wide lists are UTF-16LE; ANSI lists (fWide=0) are rejected.
func decodeHDrop(b []byte) ([]string, error) {
	if len(b) < dropFilesSize {
		return nil, errors.New("hdrop: truncated header")
	}
	off := binary.LittleEndian.Uint32(b[0:])
	if off < dropFilesSize || uint64(off) > uint64(len(b)) {
		return nil, errors.New("hdrop: bad file list offset")
	}
	if binary.LittleEndian.Uint32(b[16:]) == 0 {
		return nil, errors.New("hdrop: ANSI file list not supported")
	}
	body := b[off:]
	var out []string
	var cur []uint16
	for i := 0; i+1 < len(body); i += 2 {
		u := binary.LittleEndian.Uint16(body[i:])
		if u != 0 {
			cur = append(cur, u)
			continue
		}
		if len(cur) == 0 {
			return out, nil // double NUL
		}
		out = append(out, string(utf16.Decode(cur)))
		cur = nil
	}
	return nil, errors.New("hdrop: file list not terminated")
}
