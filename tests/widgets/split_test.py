"""k-split: the grip drags --k-side, folds and unfolds the side, keys nudge it, the side can sit on the right, and data-k-split-key keeps it.

Run: cd tests && python3 -m unittest split_test   (needs playwright)
"""
from kitpage import KitPage

SPLIT = """
<div id="s" class="k-split" style="--k-side:14rem;width:800px;height:200px" data-k-split-key="t">
  <div id="side">Side</div>
  <div id="main"><button id="fold" data-k-split-toggle>Fold</button></div>
  <div id="g" class="k-split-grip" role="separator" aria-orientation="vertical" tabindex="0" aria-label="Resize"></div>
</div>
<button id="outside" data-k-split-toggle="s">Fold from outside</button>
<div id="e" class="k-split" data-side="end" data-rail style="--k-side:12rem;width:800px;height:100px">
  <div id="emain">Main</div><div id="eside">Side</div>
  <div class="k-split-grip" role="separator" aria-orientation="vertical" tabindex="0" aria-label="Resize"></div>
</div>"""


class Split(KitPage):
    def open(self):
        self.page.set_viewport_size({"width": 1100, "height": 700})  # 900px is the 56.25em stack breakpoint
        self.page.goto(self.url)
        self.page.evaluate("html => { document.body.innerHTML = html; return import('/kit/kit.js'); }", SPLIT)
        self.page.add_style_tag(content=".k-split, .k-split-grip { transition: none !important }")

    def w(self, sel):
        return self.page.locator(sel).bounding_box()["width"]

    def drag(self, dx, sel="#g"):
        b = self.page.locator(sel).bounding_box()
        x, y = b["x"] + b["width"] / 2, b["y"] + b["height"] / 2
        self.page.mouse.move(x, y); self.page.mouse.down(); self.page.mouse.move(x + dx, y, steps=6); self.page.mouse.up()

    def test_grip_sits_in_the_gap(self):
        self.open()
        side, main, g = (self.page.locator(s).bounding_box() for s in ("#side", "#main", "#g"))
        mid = g["x"] + g["width"] / 2
        self.assertAlmostEqual(mid, (side["x"] + side["width"] + main["x"]) / 2, delta=1)

    def test_drag_resizes_then_folds_and_unfolds(self):
        self.open()
        self.assertAlmostEqual(self.w("#side"), 224, delta=1)
        self.drag(80)
        self.assertAlmostEqual(self.w("#side"), 304, delta=2)
        self.assertEqual(self.page.get_attribute("#g", "aria-valuenow"), "19")
        self.drag(-300)  # below 70% of the 10rem min
        self.assertIsNotNone(self.page.get_attribute("#s", "data-collapsed"))
        self.assertFalse(self.page.locator("#side").is_visible())
        self.assertEqual(self.page.get_attribute("#fold", "aria-expanded"), "false")
        self.drag(200)  # pull it back out
        self.assertIsNone(self.page.get_attribute("#s", "data-collapsed"))
        self.assertGreater(self.w("#side"), 160)

    def test_main_keeps_its_minimum(self):
        self.open()
        self.drag(2000)
        self.assertGreaterEqual(self.w("#main"), 159)

    def test_toggles_and_keys(self):
        self.open()
        self.page.click("#fold")
        self.assertIsNotNone(self.page.get_attribute("#s", "data-collapsed"))
        self.page.click("#outside")
        self.assertIsNone(self.page.get_attribute("#s", "data-collapsed"))
        self.page.dblclick("#g")
        self.assertIsNotNone(self.page.get_attribute("#s", "data-collapsed"))
        self.page.focus("#g")
        self.page.keyboard.press("Enter")
        self.assertIsNone(self.page.get_attribute("#s", "data-collapsed"))
        self.page.keyboard.press("ArrowRight")
        self.assertAlmostEqual(self.w("#side"), 240, delta=1)
        self.page.keyboard.press("Home")
        self.assertAlmostEqual(self.w("#side"), 160, delta=1)

    def test_end_side_with_rail(self):
        self.open()
        eside, emain = (self.page.locator(s).bounding_box() for s in ("#eside", "#emain"))
        self.assertGreater(eside["x"], emain["x"])
        self.assertAlmostEqual(eside["width"], 192, delta=1)
        self.drag(-40, "#e .k-split-grip")  # dragging left widens a right-hand side
        self.assertAlmostEqual(self.w("#eside"), 232, delta=2)
        self.page.dblclick("#e .k-split-grip")
        self.assertAlmostEqual(self.w("#eside"), 56, delta=1)  # 3.5rem rail stays shown
        self.assertTrue(self.page.locator("#eside").is_visible())

    def test_key_keeps_width_and_fold(self):
        self.open()
        self.drag(40)
        self.page.click("#fold")
        self.open()  # same origin, fresh DOM: restored on load
        self.assertIsNotNone(self.page.get_attribute("#s", "data-collapsed"))
        self.page.click("#fold")
        self.assertAlmostEqual(self.w("#side"), 264, delta=2)
