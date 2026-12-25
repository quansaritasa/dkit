"""Nested nav groups, the outside toggle, the flush sidebar and the full-page gallery demo.

Run: cd tests && python3 -m unittest sidebar_nav_test   (needs playwright; no Go needed)
"""
import shutil
import tempfile
import unittest
from pathlib import Path

from kitpage import KitPage, WEB
from skincss import skins

SITE = WEB.parent / "templates/wails/web"
RAIL = "document.querySelector('#app-nav').hasAttribute('data-collapsed')"


class SidebarNav(KitPage):
    @classmethod
    def setUpClass(cls):
        super().setUpClass()
        for p in SITE.glob("gallery*"):
            if p.is_dir():
                shutil.copytree(p, Path(cls.tmp.name) / p.name)
            else:
                shutil.copy(p, cls.tmp.name)
        shutil.copy(SITE / "dev-reload.js", cls.tmp.name)
        (Path(cls.tmp.name) / "dev-stamp.txt").write_text("")

    def setUp(self):
        super().setUp()
        self.open()

    def open(self, query="", width=1280):
        self.page.set_viewport_size({"width": width, "height": 800})
        self.page.goto(self.url + "gallery-app.html" + query)
        self.page.wait_for_selector("#visits tbody tr")

    def css(self, sel, prop):
        return self.page.evaluate("([s, p]) => getComputedStyle(document.querySelector(s))[p]", [sel, prop])

    def test_group_opens_by_mouse_and_key(self):
        group = self.page.locator(".k-sidenav-group", has_text="Storage")
        head, sub = group.locator("summary"), group.locator(".k-sidenav-sub")
        self.assertFalse(sub.is_visible())
        head.click()
        self.assertTrue(sub.is_visible())
        head.press("Enter")
        self.assertFalse(sub.is_visible())

    def test_sub_labels_line_up_with_the_group_label(self):
        x = lambda sel: self.page.locator(sel).first.bounding_box()["x"]
        self.assertAlmostEqual(x("summary .k-sidenav-label"), x(".k-sidenav-sub .k-sidenav-label"), delta=1)
        icon = self.page.locator("summary .k-icon svg").first.bounding_box()
        line = self.page.locator(".k-sidenav-sub").first.bounding_box()
        self.assertAlmostEqual(icon["x"] + icon["width"] / 2, line["x"], delta=1.5)

    def test_outside_toggle_folds_and_names_stay(self):
        self.page.click("#nav-toggle")
        self.assertTrue(self.page.evaluate(RAIL))
        self.assertEqual(self.page.get_attribute("#nav-toggle", "aria-expanded"), "false")
        self.assertFalse(self.page.locator(".k-sidenav-sub").first.is_visible())
        self.assertEqual(self.page.get_attribute("#account", "data-tip"), "Ada Lovelace")
        self.assertEqual(self.page.get_by_role("button", name="Ada Lovelace").count(), 1)  # hidden text still names the row
        self.assertLessEqual(self.page.evaluate("(n => n.scrollWidth - n.clientWidth)(document.querySelector('.k-sidenav'))"), 0)
        self.page.click("#nav-toggle")
        self.assertFalse(self.page.evaluate(RAIL))
        self.assertEqual(self.page.get_attribute("#nav-toggle", "aria-expanded"), "true")

    def test_rail_click_opens_the_sidebar_and_that_group(self):
        for name in ("Lab work", "Storage"):  # one open before, one closed
            with self.subTest(group=name):
                self.page.click("#nav-toggle")
                self.page.locator("summary", has_text=name).click()
                self.assertFalse(self.page.evaluate(RAIL))
                self.assertIsNotNone(self.page.locator(".k-sidenav-group", has_text=name).get_attribute("open"))

    def test_flush_in_every_skin(self):
        for skin in ["classic", *skins()]:
            for depth in ("", "depth"):
                with self.subTest(skin=skin, depth=depth):
                    self.open("?skin=" + skin)
                    self.page.evaluate("d => document.documentElement.dataset.kCustom = d", depth)
                    for sel, line in ((".k-sidebar", "borderInlineEndWidth"), (".k-navbar", "borderBottomWidth")):
                        self.assertEqual(self.css(sel, "borderTopLeftRadius"), "0px")
                        self.assertEqual(self.css(sel, "clipPath"), "none")
                        self.assertEqual(self.css(sel, "boxShadow"), "none")
                        self.assertNotEqual(self.css(sel, line), "0px")
                    box = self.page.locator(".k-sidebar").bounding_box()
                    self.assertEqual((box["x"], box["y"], box["height"]), (0, 0, 800))

    def test_page_itself_never_scrolls(self):
        for width in (1280, 390):
            with self.subTest(width=width):
                self.open(width=width)
                over = self.page.evaluate("(d => [d.scrollWidth - d.clientWidth, d.scrollHeight - d.clientHeight])(document.documentElement)")
                self.assertEqual(over, [0, 0])

    def test_account_menu_switches_theme(self):
        dark = "import('/kit/kit.js').then(k => k.theme.isDark)"
        before = self.page.evaluate(dark)
        self.page.click("#account")
        self.page.click(".k-menu-item:has-text('Switch theme')")
        self.assertNotEqual(self.page.evaluate(dark), before)

    def test_filters(self):
        rows = self.page.locator("#visits tbody tr")
        self.assertEqual(rows.count(), 48)
        self.page.click("#status [data-value=Overdue]")
        self.assertEqual(set(self.page.locator("#visits .k-badge").all_inner_texts()), {"Overdue"})
        before = rows.count()
        self.page.uncheck("#recent")
        self.assertGreater(rows.count(), before)


if __name__ == "__main__":
    unittest.main()
