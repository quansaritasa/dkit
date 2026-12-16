//go:build windows

package kitwails

import (
	"os"

	"github.com/wailsapp/wails/v3/pkg/application"
	"golang.org/x/sys/windows"
	"golang.org/x/sys/windows/registry"
)

// switchMenu is the window menu with a "Switch app" submenu; nil with fewer than two apps. self is this app's
// position (-1 when unknown), shown checked and disabled.
func switchMenu(apps []App, self int) *application.Menu {
	if len(apps) < 2 {
		return nil
	}
	m := application.NewMenu()
	sub := m.AddSubmenu("Switch app")
	for i, a := range apps {
		if i == self {
			sub.AddCheckbox(a.Name, true).SetEnabled(false)
			continue
		}
		link := a.Scheme + "://"
		sub.Add(a.Name).OnClick(func(*application.Context) { openLink(link) })
	}
	return m
}

// openLink hands a link to the shell, which starts the app registered for its scheme (or wakes the running one).
func openLink(link string) {
	verb, _ := windows.UTF16PtrFromString("open")
	file, _ := windows.UTF16PtrFromString(link)
	_ = windows.ShellExecute(0, verb, file, nil, nil, windows.SW_SHOWNORMAL)
}

// addAppSwitch has nothing to do after start on Windows: the menu is set when the window is made.
func addAppSwitch(*application.WebviewWindow, []App) {}

// registerSelf points this app's scheme at its exe under HKCU (no admin rights), so the other apps can open it; a
// moved app fixes itself on the next start.
func registerSelf(apps []App, self int) {
	if self < 0 || apps[self].Scheme == "" {
		return
	}
	exe, err := os.Executable()
	if err != nil {
		return
	}
	s := apps[self].Scheme
	base := `Software\Classes\` + s
	for _, k := range []struct{ path, name, val string }{
		{base, "", "URL:" + s},
		{base, "URL Protocol", ""},
		{base + `\shell\open\command`, "", `"` + exe + `" "%1"`},
	} {
		key, _, err := registry.CreateKey(registry.CURRENT_USER, k.path, registry.SET_VALUE)
		if err != nil {
			return
		}
		_ = key.SetStringValue(k.name, k.val)
		key.Close()
	}
}
