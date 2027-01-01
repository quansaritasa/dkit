package kitwails

import (
	"slices"
	"testing"
)

func TestWindowsOptions(t *testing.T) {
	for _, tc := range []struct {
		name string
		args []string
	}{
		{"none", nil},
		{"debug port", []string{"--remote-debugging-port=9222"}},
	} {
		t.Run(tc.name, func(t *testing.T) {
			got := windowsOptions(Options{BrowserArgs: tc.args}).AdditionalBrowserArgs
			if !slices.Equal(got, tc.args) {
				t.Fatalf("AdditionalBrowserArgs = %v, want %v", got, tc.args)
			}
		})
	}
}

func TestSelfIndex(t *testing.T) {
	apps := []App{{Name: "a", BundleID: "com.x.a"}, {Name: "nobundle"}, {Name: "b", BundleID: "com.x.b"}}
	for _, tc := range []struct {
		id   string
		want int
	}{{"com.x.a", 0}, {"com.x.b", 2}, {"", -1}, {"other", -1}} { // "" must not match the entry with no BundleID
		if got := selfIndex(apps, tc.id); got != tc.want {
			t.Errorf("selfIndex(%q) = %d, want %d", tc.id, got, tc.want)
		}
	}
}
