//go:build !darwin

package kitwails

import "github.com/wailsapp/wails/v3/pkg/application"

func addAppSwitch(*application.WebviewWindow, []App) {}
