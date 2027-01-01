"""The gallery "Layout and forms" section: rows, columns, a form that validates, record rows.

Run: cd tests && python3 -m unittest gallery_layout_test   (needs playwright and Go)
"""
import unittest

from server import Server

BOX = "(s) => { const r = document.querySelector(s).getBoundingClientRect(); return [r.left, r.right, r.top]; }"


class GalleryLayout(Server):
    def setUp(self):
        self.page = self.browser.new_page(viewport={"width": 1280, "height": 900})
        self.errors = []
        self.page.on("pageerror", lambda e: self.errors.append(str(e)))
        self.page.goto(self.url.replace("/#", "/gallery.html#"))
        self.page.wait_for_selector("#demo-form")

    def tearDown(self):
        self.page.close()
        self.assertEqual(self.errors, [])

    def test_columns_and_end_slot(self):
        cols = self.page.evaluate("[...document.querySelectorAll('#demo-form .k-grid > .k-field')].slice(0, 2).map((f) => f.getBoundingClientRect().top)")
        self.assertAlmostEqual(cols[0], cols[1], delta=1)  # k-cols-2: first two fields share a row
        form, save = self.page.evaluate(BOX, "#demo-form"), self.page.evaluate(BOX, "#demo-form [type=submit]")
        self.assertAlmostEqual(save[1], form[1], delta=1)  # k-end pushes the actions to the inline end

    def test_submit_marks_and_focuses_invalid_fields(self):
        self.page.click("#demo-form [type=submit]")
        self.assertEqual(self.page.locator('#demo-form [aria-invalid="true"]').count(), 3)
        self.assertEqual(self.page.evaluate("document.activeElement.name"), "first")
        self.assertIn("3 fields", self.page.inner_text("#demo-form-status"))
        self.page.fill("#demo-form [name=first]", "Ada")
        self.page.fill("#demo-form [name=last]", "Lovelace")
        self.page.fill("#demo-form [name=email]", "nope")
        self.page.click("#demo-form [type=submit]")
        self.assertTrue(self.page.is_visible("#demo-form-email"))
        self.page.fill("#demo-form [name=email]", "ada@example.com")
        self.page.click("#demo-form [type=submit]")
        self.assertEqual(self.page.locator("#demo-form [aria-invalid]").count(), 0)
        self.assertIn("Saved", self.page.inner_text("#demo-form-status"))
        self.page.click("#demo-form [type=reset]")
        self.assertEqual(self.page.inner_text("#demo-form-status"), "")

    def test_record_rows(self):
        self.assertEqual(self.page.locator("#demo-rows .k-list-item").count(), 3)


if __name__ == "__main__":
    unittest.main()
