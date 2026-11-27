package kit

import (
	"bytes"
	"io"
	"io/fs"
	"time"
)

type mem struct {
	name string
	*bytes.Reader
	size int64
}

func memFile(name, body string) fs.File {
	return &mem{name: name, Reader: bytes.NewReader([]byte(body)), size: int64(len(body))}
}

func (m *mem) Stat() (fs.FileInfo, error) { return m, nil }
func (m *mem) Close() error               { return nil }
func (m *mem) Name() string               { return m.name }
func (m *mem) Size() int64                { return m.size }
func (m *mem) Mode() fs.FileMode          { return 0o444 }
func (m *mem) ModTime() time.Time         { return time.Time{} }
func (m *mem) IsDir() bool                { return false }
func (m *mem) Sys() any                   { return nil }

var _ io.Seeker = (*mem)(nil)
