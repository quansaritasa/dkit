"""The gallery demos for popups, the file drop area and the decision tree open and work.

Run: cd tests && python3 -m unittest gallery_popups_test   (needs playwright and Go)
"""
import unittest

from server import Server

# button id -> what must show up
POPUPS = {
    "demo-movable": "dialog.k-dialog-win[open]",
    "demo-palette": "dialog.k-palette[open] .k-menu-item",
    "demo-shortcuts": "dialog.k-shortcuts[open]",
    "demo-folderpicker": "dialog.k-folderpicker[open] .k-item",
    "demo-remote": "dialog.k-remote[open] .k-remote-qr svg",
    "demo-chrome-dialog": "dialog.k-dialog[open] .k-win-head[style*='--k-head-bg']",
    "demo-chrome-noline": "dialog.k-dialog[open] .k-win-head[style*='--k-head-line: none']",
    "demo-chrome-nohead": "dialog.k-dialog[open][aria-label='Delete'] .k-dialog-foot",
}
# button id -> what must show up; these close on Escape but are not <dialog>s
FLOATS = {
    "demo-chrome-drawer": ".k-drawer[open] .k-drawer-foot .k-btn",
    "demo-chrome-popover": ".k-popover .k-popover-foot .k-btn",
    "demo-chrome-menu": ".k-menu .k-menu-head[style*='--k-head-bg']",
}


class GalleryPopups(Server):
    def setUp(self):
        self.page = self.browser.new_page(viewport={"width": 1280, "height": 900})
        self.errors = []
        self.page.on("pageerror", lambda e: self.errors.append(str(e)))
        self.page.goto(self.url.replace("/#", "/gallery.html#"))
        self.page.wait_for_selector("#demo-dtree")

    def tearDown(self):
        self.page.close()
        self.assertEqual(self.errors, [])

    def test_every_popup_opens_and_closes(self):
        for button, popup in POPUPS.items():
            with self.subTest(button):
                self.page.click("#" + button)
                self.page.locator(popup).first.wait_for(timeout=3000)
                self.page.keyboard.press("Escape")
                self.page.locator("dialog[open]").wait_for(state="detached", timeout=3000)

    def test_chrome_floats_open_and_close(self):
        for button, popup in FLOATS.items():
            with self.subTest(button):
                self.page.click("#" + button)
                self.page.locator(popup).first.wait_for(timeout=3000)
                self.page.keyboard.press("Escape")
                self.page.locator(popup).first.wait_for(state="detached", timeout=3000)

    def test_folder_tree_browses(self):
        self.page.click("#demo-folderpicker")
        self.page.click("dialog.k-folderpicker button:has-text('Browse folders')")
        self.page.locator(".k-folderpicker-tree [role=treeitem]:has-text('projects')").wait_for(timeout=3000)

    def test_drop_area_and_tree(self):
        self.page.set_input_files("#demo-dropzone input[type=file]", {"name": "a.txt", "mimeType": "text/plain", "buffer": b"hi"})
        self.assertEqual(self.page.locator("#demo-dropzone .k-dropzone-thumb").count(), 1)
        self.assertEqual(self.page.locator("#demo-dtree .k-dtree-node").count(), 2)


if __name__ == "__main__":
    unittest.main()
