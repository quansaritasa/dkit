"""base/grip.js: the sidebar and split grips share one helper, so each has what the other had — ARIA values, Home/End and
a storage key on the sidebar, RTL mirroring on the split.

Run: cd tests && python3 -m unittest widgets.grip_test   (needs playwright)
"""
from kitpage import KitPage

SIDEBAR = """<div class="k-shell" style="height:300px"><aside class="k-sidebar" id="sb" data-k-sidebar-key="t" style="--k-sidebar-w: 15rem">
<nav class="k-sidenav"><a class="k-sidenav-item" href="#a"><span class="k-icon"></span><span class="k-sidenav-label">Runs</span></a></nav>
<div class="k-sidebar-grip" role="separator" aria-orientation="vertical" aria-label="Resize" tabindex="0"></div></aside><main style="flex:1">Page</main></div>"""

SPLIT = """<div id="s" class="k-split" style="--k-side:14rem;width:800px;height:200px">
<div id="side">Side</div><div id="main">Main</div>
<div id="g" class="k-split-grip" role="separator" aria-orientation="vertical" tabindex="0" aria-label="Resize"></div></div>"""


class Grip(KitPage):
    def load(self, html, rtl=False):
        self.page.set_viewport_size({"width": 1100, "height": 700})
        self.page.goto(self.url)
        self.page.evaluate("([h, rtl]) => { document.dir = rtl ? 'rtl' : 'ltr'; document.body.innerHTML = h; return import('/kit/kit.js') }", [html, rtl])
        self.page.add_style_tag(content="* { transition: none !important }")

    def style(self, sel):
        return self.page.get_attribute(sel, "style")

    def test_sidebar_home_end_and_aria(self):
        self.load(SIDEBAR)
        g = "#sb .k-sidebar-grip"
        self.page.press(g, "End")
        self.assertIn("--k-sidebar-w: 30rem", self.style("#sb"))
        self.assertEqual([self.page.get_attribute(g, a) for a in ("aria-valuemin", "aria-valuenow", "aria-valuemax")], ["0", "30", "30"])
        self.page.press(g, "Home")
        self.assertIn("--k-sidebar-w: 10rem", self.style("#sb"))
        self.assertEqual(self.page.get_attribute(g, "aria-valuenow"), "10")

    def test_sidebar_key_keeps_width_and_fold(self):
        self.load(SIDEBAR)
        self.page.press("#sb .k-sidebar-grip", "ArrowRight")
        self.page.press("#sb .k-sidebar-grip", "Enter")
        self.load(SIDEBAR.replace("--k-sidebar-w: 15rem", "--k-sidebar-w: 12rem"))  # fresh DOM: restored on load
        self.assertIsNotNone(self.page.get_attribute("#sb", "data-collapsed"))
        self.assertEqual(self.page.get_attribute("#sb .k-sidenav-item", "data-tip"), "Runs")
        self.assertIn("--k-sidebar-w: 16rem", self.style("#sb"))

    def test_sidebar_drag_far_below_min_collapses_on_release(self):
        self.load(SIDEBAR)
        b = self.page.locator("#sb .k-sidebar-grip").bounding_box()
        x, y = b["x"] + b["width"] / 2, b["y"] + 50
        self.page.mouse.move(x, y); self.page.mouse.down(); self.page.mouse.move(x - 200, y, steps=6)
        self.assertIsNone(self.page.get_attribute("#sb", "data-collapsed"), "folds only on release")
        self.page.mouse.up()
        self.assertIsNotNone(self.page.get_attribute("#sb", "data-collapsed"))

    def test_split_arrows_mirror_in_rtl(self):
        for rtl, key in ((False, "ArrowRight"), (True, "ArrowLeft")):
            with self.subTest(rtl=rtl):
                self.load(SPLIT, rtl)
                self.page.press("#g", key)
                self.assertEqual(self.page.get_attribute("#g", "aria-valuenow"), "15")

    def test_split_drag_in_rtl_follows_the_pointer(self):
        self.load(SPLIT, rtl=True)
        side = self.page.locator("#side").bounding_box()
        self.assertGreater(side["x"], 400, "RTL puts the start side on the right")
        b = self.page.locator("#g").bounding_box()
        x, y = b["x"] + b["width"] / 2, b["y"] + 50
        self.page.mouse.move(x, y); self.page.mouse.down(); self.page.mouse.move(x - 40, y, steps=6); self.page.mouse.up()
        self.assertAlmostEqual(self.page.locator("#side").bounding_box()["width"], side["width"] + 40, delta=2)
