package filelist

import (
	"testing"
	"time"
)

func ms(y int, m time.Month, d int) int64 {
	return time.Date(y, m, d, 12, 0, 0, 0, time.Local).UnixMilli()
}

func names(g Group) []string {
	var n []string
	for _, it := range g.Items {
		n = append(n, it.Name)
	}
	return n
}

func eq(a, b []string) bool {
	if len(a) != len(b) {
		return false
	}
	for i := range a {
		if a[i] != b[i] {
			return false
		}
	}
	return true
}

func TestNaturalAndSort(t *testing.T) {
	es := []Entry{{Name: "b10.md"}, {Name: "B2.md"}, {Name: "a.md"}}
	SortEntries(es, "name-asc")
	if es[0].Name != "a.md" || es[1].Name != "B2.md" || es[2].Name != "b10.md" {
		t.Fatalf("%v", es)
	}
	SortEntries(es, "name-desc")
	if es[0].Name != "b10.md" {
		t.Fatalf("%v", es)
	}
}

func TestSortTiesAndFallbacks(t *testing.T) {
	es := []Entry{{Name: "b", Size: 5}, {Name: "a", Size: 5}, {Name: "c"}}
	SortEntries(es, "size-desc")
	if es[0].Name != "a" || es[1].Name != "b" || es[2].Name != "c" {
		t.Fatalf("size: %v", es)
	}
	bt := []Entry{{Name: "x", Mtime: 9}, {Name: "y", Btime: 5, Mtime: 20}}
	SortEntries(bt, "btime-asc") // x: btime falls back to mtime 9; y: 5
	if bt[0].Name != "y" {
		t.Fatalf("btime: %v", bt)
	}
	if len(SortModes) != 8 {
		t.Fatal("modes")
	}
}

func TestTypeKey(t *testing.T) {
	cases := map[string]string{"a.md": "md", "a.txt": "txt", "a.go": "code", "a.html": "code", "a.csv": "csv",
		"a.png": "image", "a.mp4": "video", "a.mp3": "audio", "a.pdf": "pdf", "a.epub": "epub", "a.docx": "docx",
		"a.zip": "zip", "a.xyz": "other"}
	for n, w := range cases {
		if g := TypeKey(n); g != w {
			t.Errorf("%s = %s want %s", n, g, w)
		}
	}
}

func TestTypesMenu(t *testing.T) {
	if !TypeOK(NoTypes(), "a.xyz") {
		t.Fatal("none checked passes all")
	}
	on := ToggleType(NoTypes(), "md")
	if TypeOK(on, "a.xyz") || !TypeOK(on, "a.md") || TypeOK(on, "a.go") {
		t.Fatal("other is dropped when a box is on")
	}
	iso := IsolateType("pdf")
	if !iso["pdf"] || iso["md"] {
		t.Fatal("isolate")
	}
	if !ToggleAll(NoTypes())["zip"] || AnyChecked(ToggleAll(AllTypes())) {
		t.Fatal("select all / clear")
	}
}

func TestArrangeFilterAnd(t *testing.T) {
	es := []Entry{{Path: "/r/a.md", Name: "a.md"}, {Path: "/r/b.md", Name: "b.md"}, {Path: "/r/c.go", Name: "c.go"}}
	p := Opts{}
	p.Types = ToggleType(NoTypes(), "md")
	nm := func(e Entry) bool { return e.Name != "a.md" }
	g := Arrange(es, p, nm, map[string]bool{"/r/b.md": true, "/r/c.go": true})
	if len(g) != 1 || !eq(names(g[0]), []string{"b.md"}) {
		t.Fatalf("%+v", g)
	}
}

func TestArrangeDateAndType(t *testing.T) {
	es := []Entry{
		{Name: "old.md", Mtime: ms(2024, 1, 5)}, {Name: "new.md", Mtime: ms(2024, 3, 9)},
		{Name: "none.md"}, {Name: "x.go", Mtime: ms(2024, 3, 9)},
	}
	p := Opts{}
	p.Group, p.Sort = "date", "mtime-desc"
	g := Arrange(es, p, nil, nil)
	if len(g) != 3 || g[0].Label != "03/09" || g[1].Label != "01/05" || g[2].Key != "undated" {
		t.Fatalf("%+v", g)
	}
	p.Sort = "mtime-asc"
	if g = Arrange(es, p, nil, nil); g[0].Label != "01/05" {
		t.Fatalf("asc %+v", g)
	}
	p.Group, p.Sort = "type", "name-asc"
	g = Arrange(es, p, nil, nil)
	if len(g) != 2 || g[0].Key != "md" || g[1].Key != "code" {
		t.Fatalf("type %+v", g)
	}
}

func TestFlatDup(t *testing.T) {
	es := []Entry{{Path: "/a/R.md", Name: "R.md"}, {Path: "/b/R.md", Name: "R.md"}, {Path: "/b/z.md", Name: "z.md"}}
	p := Opts{}
	p.Group = "flat"
	g := Arrange(es, p, nil, nil)[0]
	if !g.Items[0].Dup || !g.Items[1].Dup || g.Items[2].Dup {
		t.Fatalf("%+v", g.Items)
	}
}


func TestKind(t *testing.T) {
	cases := map[string]string{"a.md": "file", "x/b.SVG": "image", "Dockerfile": "code", ".env.local": "code",
		"a.mobi": "epub", "a.tsv": "csv", "a.xyz": "", "noext": ""}
	for n, w := range cases {
		if g := Kind(n); g != w {
			t.Errorf("%s = %q want %q", n, g, w)
		}
	}
	if !IsText("a.tsv") || IsText("a.pdf") {
		t.Fatal("IsText")
	}
}

func TestOptsNormalize(t *testing.T) {
	o := Opts{Group: "bogus", Sort: "nope", Types: map[string]bool{"md": true, "junk": true}}.Normalize()
	if o.Group != "folder" || o.Sort != "name-asc" || !o.Types["md"] || o.Types["junk"] {
		t.Fatalf("%+v", o)
	}
	if g := Arrange([]Entry{{Name: "a.md"}}, Opts{}, nil, nil); len(g) != 1 || g[0].Kind != "folder" || g[0].Items[0].Type != "md" {
		t.Fatalf("%+v", g)
	}
}
