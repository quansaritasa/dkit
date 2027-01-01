package filelist

import (
	"fmt"
	"testing"
)

// BenchmarkSortNames sorts 20k mixed-case names with digit runs, as Arrange does on every regroup.
func BenchmarkSortNames(b *testing.B) {
	base := make([]Entry, 20000)
	for i := range base {
		base[i] = Entry{Name: fmt.Sprintf("Photo_%d IMG-%03d.JPG", (i*7919)%20000, i%977)}
	}
	es := make([]Entry, len(base))
	b.ReportAllocs()
	for b.Loop() {
		copy(es, base)
		SortEntries(es, "name-asc")
	}
}
