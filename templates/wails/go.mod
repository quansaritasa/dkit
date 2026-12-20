module example.com/myapp

go 1.24

require github.com/quansaritasa/dkit v0.7.30

// In-repo only: lets the template build against the local dkit. Delete after copying the template.
replace github.com/quansaritasa/dkit => ../..
