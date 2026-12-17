"""The gallery renders every section and control in both skins (classic and geo) without page errors.

Run: cd tests && python3 -m unittest gallery_skin_test   (needs playwright and Go)
"""
import unittest

from ui_test import Server

CONTROLS = ["btn", "input", "select", "textarea", "check", "radio", "switch", "seg", "tabs", "card", "badge", "vtable-th",
            "tree-label", "alert", "progress", "label", "navbar", "breadcrumbs", "avatar"]


class GallerySkin(Server):
    def tearDown(self):
        pass  # each test opens and closes its own page and checks its own errors

    def open(self, skin):
        page = self.browser.new_page(viewport={"width": 1280, "height": 900})
        errors = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.add_init_script("try { localStorage.removeItem('kit-skin') } catch (e) {}")
        page.goto(self.url.replace("/#", "/gallery.html#"))
        page.wait_for_selector("#demo-dtree")
        page.select_option("#skin-select", skin)
        return page, errors

    def check_skin(self, skin):
        page, errors = self.open(skin)
        try:
            self.assertEqual(page.evaluate("document.documentElement.dataset.skin || ''"), skin)
            for i in range(page.locator("#sections > section").count()):
                box = page.locator("#sections > section").nth(i).bounding_box()
                self.assertTrue(box and box["width"] > 0 and box["height"] > 0, f"{skin} section {i}")
            for name in CONTROLS:
                with self.subTest(skin=skin, control=name):
                    w = page.evaluate("""n => [...document.querySelectorAll('.k-' + n)]
                        .reduce((m, e) => Math.max(m, e.getBoundingClientRect().width), 0)""", name)
                    self.assertGreater(w, 0)
            clip = page.evaluate("getComputedStyle(document.querySelector('.k-btn')).clipPath")
            corner = page.evaluate("getComputedStyle(document.documentElement).getPropertyValue('--k-corner').trim()")
            if skin:
                self.assertNotEqual(clip, "none")
                self.assertEqual(corner, "chamfer")
            else:
                self.assertEqual(clip, "none")
                self.assertEqual(corner, "round")
            return page, errors
        finally:
            self.assertEqual(errors, [])

    def test_classic(self):
        page, _ = self.check_skin("")
        page.close()

    def test_geo(self):
        page, _ = self.check_skin("geo")
        page.close()

    def test_reduced_motion_stops_pulse(self):
        page, _ = self.open("geo")
        page.emulate_media(reduced_motion="reduce")
        page.focus(".k-btn")
        name = page.evaluate("getComputedStyle(document.activeElement).animationName")
        self.assertEqual(name, "none")
        page.close()


if __name__ == "__main__":
    unittest.main()
