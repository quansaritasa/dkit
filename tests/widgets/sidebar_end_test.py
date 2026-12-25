"""k-sidebar-end: a sidebar docked on the far side. Grip, flush line, drag, arrows and rail tips follow its side, in LTR and RTL.

Run: cd tests && python3 -m unittest widgets.sidebar_end_test   (needs playwright; no Go needed)
"""
import unittest

from kitpage import KitPage

SHELL = """<div class="k-shell" style="height:400px"><main style="flex:1">Page</main>
<aside class="k-sidebar k-sidebar-flush k-sidebar-end" id="end" style="--k-sidebar-w: 15rem">
<nav class="k-sidenav"><a class="k-sidenav-item" href="#a"><span class="k-icon"></span><span class="k-sidenav-label">Details</span></a></nav>
<div class="k-sidebar-grip" role="separator" aria-orientation="vertical" aria-label="Resize" tabindex="0"></div></aside></div>"""


class SidebarEnd(KitPage):
    def load(self, rtl=False):
        self.page.evaluate("([h, rtl]) => { document.dir = rtl ? 'rtl' : 'ltr'; document.body.innerHTML = h; return import('/kit/kit.js') }", [SHELL, rtl])

    def box(self, sel):
        return self.page.locator(sel).bounding_box()

    def width(self):
        return self.box("#end")["width"]

    def test_docks_on_the_far_side_with_grip_and_line_inside(self):
        for rtl in (False, True):
            with self.subTest(rtl=rtl):
                self.load(rtl)
                side, grip = self.box("#end"), self.box("#end .k-sidebar-grip")
                inner = side["x"] + side["width"] if rtl else side["x"]  # the edge that faces the page
                self.assertAlmostEqual(side["x"] if rtl else side["x"] + side["width"], 0 if rtl else 900, delta=1)
                self.assertAlmostEqual(grip["x"] + (grip["width"] if rtl else 0), inner, delta=1)
                line = self.page.evaluate("s => { const c = getComputedStyle(document.querySelector(s)); return [c.borderLeftWidth, c.borderRightWidth] }", "#end")
                self.assertEqual(line, ["0px", "1px"] if rtl else ["1px", "0px"])

    def test_drag_toward_the_page_widens(self):
        self.load()
        side, grip = self.box("#end"), self.box("#end .k-sidebar-grip")
        x, y = grip["x"] + grip["width"] / 2, grip["y"] + 50
        self.page.mouse.move(x, y)
        self.page.mouse.down()
        self.page.mouse.move(x - 40, y, steps=4)
        self.page.mouse.up()
        self.assertAlmostEqual(self.width(), side["x"] + side["width"] - (x - 40), delta=1)  # the edge follows the pointer

    def test_arrows_follow_the_side(self):
        for rtl, key in ((False, "ArrowLeft"), (True, "ArrowRight")):
            with self.subTest(rtl=rtl):
                self.load(rtl)
                self.page.press("#end .k-sidebar-grip", key)
                self.assertIn("16rem", self.page.get_attribute("#end", "style"))

    def test_rail_tips_point_at_the_page(self):
        for rtl, pos in ((False, "left"), (True, "right")):
            with self.subTest(rtl=rtl):
                self.load(rtl)
                self.page.evaluate("import('/kit/kit.js').then(k => k.sidebar(document.querySelector('#end'), true))")
                self.assertEqual(self.page.get_attribute("#end .k-sidenav-item", "data-tip-pos"), pos)


if __name__ == "__main__":
    unittest.main()
