"""Demo page switcher and the forms demo page (gallery-forms.html): tabs, validation, password match.

Run: cd tests && python3 -m unittest gallery_forms_test   (needs playwright and Go)
"""
import unittest

from server import Server


class Base(Server):
    PAGE = "gallery-forms.html"

    def setUp(self):
        self.page = self.browser.new_page(viewport={"width": 1280, "height": 900})
        self.errors = []
        self.page.on("pageerror", lambda e: self.errors.append(str(e)))
        self.page.goto(self.url.replace("/#", "/" + self.PAGE + "#"))
        self.page.wait_for_selector("#page-switch .k-icon")

    def tearDown(self):
        self.page.close()
        self.assertEqual(self.errors, [])

    def pick(self, label):
        self.page.click("#page-switch")
        self.page.click(f'.k-menu-item:has-text("{label}")')


class Switcher(Base):
    PAGE = "gallery.html"

    def test_lists_pages_and_opens_one(self):
        self.page.click("#page-switch")
        items = self.page.locator(".k-menu .k-menu-item")
        self.assertEqual(items.count(), 4)
        self.assertEqual(self.page.get_attribute('.k-menu-item:has-text("Gallery")', "aria-checked"), "true")
        self.assertEqual(self.page.get_attribute(".k-menu-item[data-active]", "aria-checked"), "true")  # opens on the current page, not the first row
        self.page.keyboard.press("Escape")
        self.page.goto(self.url.replace("/#", "/gallery-forms.html#"))
        self.page.wait_for_selector("#page-switch .k-icon")
        self.page.click("#page-switch")
        self.assertIn("Forms", self.page.inner_text(".k-menu-item[data-active]"))
        self.page.keyboard.press("Escape")
        self.page.go_back()
        self.page.wait_for_selector("#page-switch .k-icon")
        self.pick("App demo")
        self.page.wait_for_url("**/gallery-app.html")
        self.page.go_back()
        self.page.wait_for_selector("#page-switch .k-icon")
        self.pick("Forms")
        self.page.wait_for_url("**/gallery-forms.html*")
        self.page.wait_for_selector("#signin-form")


class Forms(Base):
    def test_tabs_switch_panels_and_hash(self):
        self.assertTrue(self.page.is_visible("#p-signin"))
        self.page.click('[data-tab="register"]')
        self.assertTrue(self.page.is_visible("#p-register"))
        self.assertTrue(self.page.is_hidden("#p-signin"))
        self.assertIn("?tab=register", self.page.url)
        self.assertIn("#token=", self.page.url)  # the host token in the hash survives
        self.page.reload()
        self.page.wait_for_selector("#p-register:not([hidden])")

    def test_signin_requires_fields(self):
        self.page.click("#signin-form [type=submit]")
        self.assertEqual(self.page.locator('#signin-form [aria-invalid="true"]').count(), 2)
        self.assertEqual(self.page.evaluate("document.activeElement.name"), "email")
        self.page.fill("#signin-form [name=email]", "ada@example.com")
        self.page.fill("#signin-form [name=password]", "longenough")
        self.page.click("#signin-form [type=submit]")
        self.assertIn("Saved", self.page.inner_text("#signin-status"))

    def test_register_password_match_and_terms(self):
        self.page.click('.k-tab[data-value="register"]')
        f = "#register-form "
        for name, v in (("first", "Ada"), ("last", "L"), ("email", "a@b.co"), ("password", "secret123"), ("confirm", "secret124")):
            self.page.fill(f + f"[name={name}]", v)
        self.page.click(f + "[type=submit]")
        self.assertEqual(self.page.evaluate("[...document.querySelectorAll('#register-form [aria-invalid=\"true\"]')].map((i) => i.name)"), ["confirm", "terms"])
        self.assertEqual(self.page.inner_text(f + '.k-field:has([name=terms]) .k-field-error'), "Accept the terms to continue.")
        self.page.fill(f + "[name=confirm]", "secret123")
        self.page.check(f + "[name=terms]")
        self.page.click(f + "[type=submit]")
        self.assertEqual(self.page.locator(f + "[aria-invalid]").count(), 0)

    def test_inspector_toggles(self):
        self.page.click("#demo-inspect")
        self.assertEqual(self.page.get_attribute("#demo-inspect", "aria-pressed"), "true")
        self.assertTrue(self.page.evaluate("window.UIInspector.isOn()"))
        self.page.evaluate("window.UIInspector.toggle()")
        self.assertEqual(self.page.get_attribute("#demo-inspect", "aria-pressed"), "false")

    def test_settings_rows_put_control_at_the_end(self):
        self.page.click('.k-tab[data-value="settings"]')
        row = self.page.evaluate("(() => { const r = document.querySelector('#set-profile .f-set-row'); const a = r.getBoundingClientRect(), b = r.lastElementChild.getBoundingClientRect(); return [a.right, b.right]; })()")
        self.assertAlmostEqual(row[0], row[1], delta=1)


if __name__ == "__main__":
    unittest.main()
