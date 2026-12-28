module example.com/myapp/desktop

go 1.26.0

require (
	example.com/myapp v0.0.0
	github.com/quansaritasa/dkit/go/kitwails v0.9.2
)

require (
	github.com/adrg/xdg v0.5.3 // indirect
	github.com/coder/websocket v1.8.14 // indirect
	github.com/go-ole/go-ole v1.3.0 // indirect
	github.com/godbus/dbus/v5 v5.2.2 // indirect
	github.com/mattn/go-colorable v0.1.14 // indirect
	github.com/mattn/go-isatty v0.0.20 // indirect
	github.com/quansaritasa/dkit v0.8.0 // indirect
	github.com/wailsapp/wails/v3 v3.0.0 // indirect
	golang.org/x/sys v0.48.0 // indirect
)

replace example.com/myapp => ../

// In-repo only: build against the local dkit. Delete after copying the template.
replace (
	github.com/quansaritasa/dkit => ../../..
	github.com/quansaritasa/dkit/go/kitwails => ../../../go/kitwails
)
