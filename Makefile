MD ?= ../md-editor
MD_DIR := web/md
CP ?= ../color-picker
CP_DIR := web/color

.PHONY: sync-md sync-color test test-full gallery pages

# Rebuild md-editor and copy its browser build into web/md. Usage: make sync-md [MD=path/to/md-editor]
sync-md:
	npm --prefix $(MD) run build
	cp $(MD)/dist/md-editor.js $(MD)/dist/md-editor.css $(MD_DIR)/
	cp $(MD)/css/base.css $(MD)/css/mermaid*.css $(MD_DIR)/
	cp $(MD)/LICENSE $(MD_DIR)/LICENSE
	rm -f $(MD_DIR)/themes/*.css
	cp $(MD)/dist/themes/*.css $(MD_DIR)/themes/
	echo "v$$(node -p "require('$(MD)/package.json').version") ($$(git -C $(MD) rev-parse --short HEAD))" > $(MD_DIR)/VERSION
	cat $(MD_DIR)/VERSION

# Rebuild color-picker and copy its ES module + CSS into web/color. Usage: make sync-color [CP=path/to/color-picker]
sync-color:
	npm --prefix $(CP) run build
	sed '/sourceMappingURL/d' $(CP)/dist/color-picker.esm.min.js > $(CP_DIR)/color-picker.js
	sed '/sourceMappingURL/d' $(CP)/dist/color-picker.min.css > $(CP_DIR)/color-picker.css
	if [ -f $(CP)/LICENSE ]; then cp $(CP)/LICENSE $(CP_DIR)/LICENSE; fi
	echo "v$$(node -p "require('$(CP)/package.json').version") ($$(git -C $(CP) rev-parse --short HEAD))" > $(CP_DIR)/VERSION
	cat $(CP_DIR)/VERSION

# Delta by default: dimpact runs only what changed since the last green full run.
# Exit 3 (no green yet, or build/test infra changed) falls back to test-full.
test:
	@dimpact -green; rc=$$?; if [ $$rc -eq 3 ]; then $(MAKE) test-full; else exit $$rc; fi

# Everything. On a clean tree (no untracked files either) a pass moves the green snapshot.
test-full:
	go test -race ./...
	cd go/kitwails && go test -race ./...
	node --test hosts/electron/test/*.test.cjs
	node --test packages/create-dkit/test/*.test.mjs
	cd hosts/tauri && cargo test
	python3 -m unittest discover -s tests -p "*_test.py"
	@if [ -z "$$(git status --porcelain)" ]; then dimpact -mark-green; fi

# Serve the gallery on a fixed port no other local app uses, and open it. Usage: make gallery [GALLERY_PORT=47821]
# It serves web files live from disk; the page applies CSS edits in place and reloads on JS/HTML edits. Windows: pwsh scripts/gallery.ps1
GALLERY_PORT ?= 47821
gallery:
	@lsof -nP -iTCP:$(GALLERY_PORT) -sTCP:LISTEN >/dev/null && { echo "port $(GALLERY_PORT) is busy: set GALLERY_PORT=..."; exit 1; } || true
	@(sleep 2; open http://127.0.0.1:$(GALLERY_PORT)/gallery.html) &
	cd templates/wails && go run ./cmd/web -addr 127.0.0.1:$(GALLERY_PORT)

# Builds the gallery site and force-pushes it to the gh-pages branch that https://quansaritasa.github.io/dkit/ serves.
# Run it after pushing main; it publishes HEAD's files, so commit first.
pages:
	@git diff --quiet HEAD -- templates/wails/web web || { echo "uncommitted changes in the site files: commit first"; exit 1; }
	sh scripts/pages.sh publish
