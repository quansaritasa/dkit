package kitwails

// App is one entry of the app switcher (Options.Apps). On macOS it is a button in the title bar, opened by its bundle
// id (CFBundleIdentifier); on Windows it is an item of a "Switch app" menu, opened by its link scheme ("dgo" opens
// dgo://), which each app registers for itself under HKCU when it runs. The running app's own entry is the one whose
// BundleID equals Options.SingleInstanceID (macOS also reads the bundle) and is shown selected.
type App struct {
	Name     string
	BundleID string
	Scheme   string
}

// OwnerApps is the author's own app family, in switcher order.
//
// Deprecated: Pass your own []App slice to Options.Apps instead of relying on package-hardcoded bundle IDs.
func OwnerApps() []App {
	return []App{
		{Name: "dcoder", BundleID: "com.quansaritasa.dcoder", Scheme: "dcoder"},
		{Name: "dgo", BundleID: "com.quansaritasa.dgo", Scheme: "dgo"},
	}
}

// selfIndex is the position of the app with bundle id id, or -1.
func selfIndex(apps []App, id string) int {
	for i, a := range apps {
		if id != "" && a.BundleID == id {
			return i
		}
	}
	return -1
}
