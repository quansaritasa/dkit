package filelist

// Types is the filter: key -> checked. No box checked shows every file.

// AnyChecked reports whether any box is on.
func AnyChecked(t map[string]bool) bool {
	for _, k := range TypeKeys {
		if t[k] {
			return true
		}
	}
	return false
}

// TypeOK: with no box checked everything passes; else only checked keys
// ("other" is dropped as soon as any box is on).
func TypeOK(t map[string]bool, name string) bool {
	return !AnyChecked(t) || t[TypeKey(name)]
}

// ToggleType flips one box.
func ToggleType(t map[string]bool, key string) map[string]bool {
	out := CloneTypes(t)
	out[key] = !out[key]
	return out
}

// IsolateType (Ctrl/Cmd+click) checks one box and unchecks the rest.
func IsolateType(key string) map[string]bool {
	out := NoTypes()
	out[key] = true
	return out
}

// AllTypes checks every box.
func AllTypes() map[string]bool {
	out := NoTypes()
	for _, k := range TypeKeys {
		out[k] = true
	}
	return out
}

// NoTypes unchecks every box: the default, which shows everything.
func NoTypes() map[string]bool {
	m := make(map[string]bool, len(TypeKeys))
	for _, k := range TypeKeys {
		m[k] = false
	}
	return m
}

// ToggleAll is the Select all / Clear row: clear when all are on, else check all.
func ToggleAll(t map[string]bool) map[string]bool {
	for _, k := range TypeKeys {
		if !t[k] {
			return AllTypes()
		}
	}
	return NoTypes()
}

// CloneTypes copies the known keys; unknown keys are dropped.
func CloneTypes(t map[string]bool) map[string]bool {
	out := NoTypes()
	for _, k := range TypeKeys {
		out[k] = t[k]
	}
	return out
}
