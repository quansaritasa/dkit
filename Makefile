MD ?= ../md-editor
MD_DIR := web/md

.PHONY: sync-md test

# Rebuild md-editor and copy its browser build into web/md. Usage: make sync-md [MD=path/to/md-editor]
sync-md:
	npm --prefix $(MD) run build
	cp $(MD)/dist/md-editor.js $(MD)/dist/md-editor.css $(MD_DIR)/
	cp $(MD)/css/base.css $(MD_DIR)/
	cp $(MD)/LICENSE $(MD_DIR)/LICENSE
	rm -f $(MD_DIR)/themes/*.css
	cp $(MD)/dist/themes/*.css $(MD_DIR)/themes/
	echo "v$$(node -p "require('$(MD)/package.json').version") ($$(git -C $(MD) rev-parse --short HEAD))" > $(MD_DIR)/VERSION
	cat $(MD_DIR)/VERSION

test:
	go test ./...
	cd go/kitwails && go test ./...
