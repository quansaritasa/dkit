//go:build !darwin && !windows

package kitwails

import "github.com/wailsapp/wails/v3/pkg/application"

func addAppSwitch(*application.WebviewWindow, []App) {}
func switchMenu([]App, int) *application.Menu        { return nil }
func registerSelf([]App, int)                        {}
