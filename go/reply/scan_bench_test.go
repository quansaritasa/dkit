package reply

import (
	"strings"
	"testing"
)

// BenchmarkScanOneLine is 300 blocks glued on one line; BenchmarkScanPerLine the same blocks one per line.
func BenchmarkScanOneLine(b *testing.B) { benchScan(b, " ") }
func BenchmarkScanPerLine(b *testing.B) { benchScan(b, "\n") }

func benchScan(b *testing.B, sep string) {
	text := strings.Repeat(`{"t":"md","text":"hello there"}`+sep, 300)
	b.ReportAllocs()
	for b.Loop() {
		if got := len(scan(text, true)); got != 300 {
			b.Fatalf("got %d blocks", got)
		}
	}
}
