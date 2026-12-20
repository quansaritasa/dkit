module example.com/myapp/desktop

go 1.26

require (
	example.com/myapp v0.0.0
	github.com/quansaritasa/dkit v0.7.30
	github.com/quansaritasa/dkit/go/kitwails v0.9.1
)

replace example.com/myapp => ../

// In-repo only: build against the local dkit. Delete after copying the template.
replace (
	github.com/quansaritasa/dkit => ../../..
	github.com/quansaritasa/dkit/go/kitwails => ../../../go/kitwails
)
