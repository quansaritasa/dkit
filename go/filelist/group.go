package filelist

import (
	"fmt"
	"sort"
	"time"
)

// Item is one arranged row; Dup flags a flat name shared by several folders.
type Item struct {
	Entry
	Dup  bool   `json:"dup,omitempty"`
	Type string `json:"type"` // Types key
	Kind string `json:"kind"` // viewer kind (image, video, pdf, epub, ...)
}

// Group is one header and its rows. Kind is folder|date|type|flat; the folder
// kind is one headerless group the page draws as a tree.
type Group struct {
	Kind  string `json:"kind"`
	Key   string `json:"key"`
	Label string `json:"label"`
	Items []Item `json:"items"`
}

// Groupings are the valid Opts.Group values; "folder" is the default.
var Groupings = []string{"folder", "date", "type", "flat"}

// Opts is how to arrange: Group (Groupings), Sort (SortModes) and the Types filter.
type Opts struct {
	Group string          `json:"group"`
	Sort  string          `json:"sort"`
	Types map[string]bool `json:"types"`
}

// Normalize puts an unknown Group or Sort back to folder and name-asc.
func (o Opts) Normalize() Opts {
	d := Opts{Group: "folder", Sort: "name-asc", Types: CloneTypes(o.Types)}
	for _, g := range Groupings {
		if o.Group == g {
			d.Group = g
		}
	}
	if ValidSort(o.Sort) {
		d.Sort = o.Sort
	}
	return d
}

// Arrange filters by name AND content AND Types, then groups and sorts.
// nameMatch nil passes every name; contentHits nil means no content search.
func Arrange(entries []Entry, p Opts, nameMatch func(Entry) bool, contentHits map[string]bool) []Group {
	p = p.Normalize()
	kept := Filter(entries, p.Types, nameMatch, contentHits)
	switch p.Group {
	case "date":
		return byDate(kept, p.Sort)
	case "type":
		return byType(kept, p.Sort)
	case "flat":
		return []Group{one("flat", flagDups(sorted(kept, p.Sort)))}
	}
	return []Group{one("folder", wrap(sorted(kept, p.Sort), nil))}
}

// Filter keeps the entries that pass name AND content AND Types, in input order.
func Filter(entries []Entry, types map[string]bool, nameMatch func(Entry) bool, contentHits map[string]bool) []Entry {
	var kept []Entry
	for _, e := range entries {
		if nameMatch != nil && !nameMatch(e) {
			continue
		}
		if contentHits != nil && !contentHits[e.Path] {
			continue
		}
		if TypeOK(types, e.Name) {
			kept = append(kept, e)
		}
	}
	return kept
}

// Ordered is one flat group in the given order (Local and Recent keep theirs).
func Ordered(es []Entry) []Group { return []Group{one("flat", wrap(es, nil))} }

func sorted(es []Entry, mode string) []Entry {
	out := append([]Entry(nil), es...)
	SortEntries(out, mode)
	return out
}

func wrap(es []Entry, dup map[string]bool) []Item {
	out := make([]Item, len(es))
	for i, e := range es {
		out[i] = Item{Entry: e, Dup: dup[e.Name], Type: TypeKey(e.Name), Kind: Kind(e.Name)}
	}
	return out
}

func one(kind string, items []Item) Group { return Group{Kind: kind, Items: items} }

func flagDups(es []Entry) []Item {
	seen, dup := map[string]bool{}, map[string]bool{}
	for _, e := range es {
		if seen[e.Name] {
			dup[e.Name] = true
		}
		seen[e.Name] = true
	}
	return wrap(es, dup)
}

// dateKey is YYYYMMDD in local time, "" when the file has no time.
func dateKey(e Entry, field string) string {
	t := fileTime(e, field)
	if t == 0 {
		return ""
	}
	return time.UnixMilli(t).Format("20060102")
}

func byDate(es []Entry, mode string) []Group {
	field, sign := sortParts(mode)
	buckets, undated := map[string][]Entry{}, []Entry{}
	for _, e := range es {
		if k := dateKey(e, field); k != "" {
			buckets[k] = append(buckets[k], e)
		} else {
			undated = append(undated, e)
		}
	}
	keys := make([]string, 0, len(buckets))
	for k := range buckets {
		keys = append(keys, k)
	}
	sort.Strings(keys)
	if sign < 0 {
		for i, j := 0, len(keys)-1; i < j; i, j = i+1, j-1 {
			keys[i], keys[j] = keys[j], keys[i]
		}
	}
	var out []Group
	for _, k := range keys {
		g := one("date", flagDups(sorted(buckets[k], mode)))
		g.Key, g.Label = k, fmt.Sprintf("%s/%s", k[4:6], k[6:8])
		out = append(out, g)
	}
	if len(undated) > 0 {
		g := one("date", flagDups(sorted(undated, "name-asc")))
		g.Key = "undated"
		out = append(out, g)
	}
	return out
}

func byType(es []Entry, mode string) []Group {
	buckets := map[string][]Entry{}
	for _, e := range es {
		k := TypeKey(e.Name)
		buckets[k] = append(buckets[k], e)
	}
	var out []Group
	for _, k := range TypeGroupOrder {
		if len(buckets[k]) == 0 {
			continue
		}
		g := one("type", flagDups(sorted(buckets[k], mode)))
		g.Key, g.Label = k, TypeLabels[k]
		out = append(out, g)
	}
	return out
}
