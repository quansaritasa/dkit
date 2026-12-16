package kitwails

// App is one entry of the title bar app switcher (Options.Apps, macOS only). Picking it opens the app by its bundle id
// (CFBundleIdentifier), so it works wherever the app was built; the running app's own entry is shown selected.
type App struct {
	Name     string
	BundleID string
}

// OwnerApps is the owner's own app family, in switcher order. Each app passes it as Options.Apps, so adding an app
// here (and bumping kitwails) lists it in every app.
func OwnerApps() []App {
	return []App{{"dcoder", "com.quansaritasa.dcoder"}, {"dgo", "com.quansaritasa.dgo"}}
}
