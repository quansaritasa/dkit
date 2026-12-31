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


PANES = """
<div class="k-split-box" style="width:400px">
  <div id="p" class="k-split" data-pane="list" style="height:200px">
    <div id="l">List <button id="open" data-k-split-pane="detail">Open</button></div>
    <div id="d"><button id="back" data-k-split-pane="list">Back</button></div>
  </div>
</div>
<div class="k-split-box" style="width:600px;height:300px">
  <div id="q" class="k-split" data-side="end" data-pane="list" style="height:300px">
    <div id="qm"><button id="qopen" data-k-split-pane="detail">Open</button></div>
    <div id="qs"><button id="qin">In</button></div>
  </div>
</div>"""


class SplitPane(KitPage):
    def open(self):
        self.page.set_viewport_size({"width": 1100, "height": 700})
        self.page.goto(self.url)
        self.page.evaluate("html => { document.body.innerHTML = html; return import('/kit/kit.js'); }", PANES)
        self.page.add_style_tag(content="* { transition: none !important }")

    def vis(self, sel):
        return self.page.locator(sel).is_visible()

    def test_stacked_shows_one_pane(self):
        self.open()
        self.assertTrue(self.vis("#l")); self.assertFalse(self.vis("#d"))
        self.page.click("#open")
        self.assertFalse(self.vis("#l")); self.assertTrue(self.vis("#d"))
        self.assertEqual(self.page.evaluate("document.activeElement.id"), "back")
        self.page.click("#back")
        self.assertTrue(self.vis("#l")); self.assertEqual(self.page.evaluate("document.activeElement.id"), "open")

    def test_show_api_fires_event(self):
        self.open()
        got = self.page.evaluate("""async () => { const k = await import('/kit/kit.js'); const r = document.getElementById('p');
          let d = null; r.addEventListener('k-split-pane', (e) => { d = e.detail.pane; }); k.splitShow(r, 'detail'); return [d, r.dataset.pane]; }""")
        self.assertEqual(got, ["detail", "detail"])

    def test_end_pane_is_a_sheet(self):
        self.open()
        self.assertFalse(self.vis("#qs"))
        self.page.click("#qopen")
        self.assertTrue(self.vis("#qs"))
        b, box = self.page.locator("#qs").bounding_box(), self.page.locator("#q").bounding_box()
        self.assertAlmostEqual(b["x"] + b["width"], box["x"] + box["width"], delta=1)  # docked right
        self.assertTrue(self.vis("#qm"))  # main stays under it
        self.assertEqual(self.page.evaluate("document.activeElement.id"), "qin")
        self.page.keyboard.press("Escape")
        self.assertFalse(self.vis("#qs"))
        self.assertEqual(self.page.evaluate("document.activeElement.id"), "qopen")

    def test_wide_split_ignores_pane(self):
        self.open()
        self.page.evaluate("document.querySelector('.k-split-box').style.width = '900px'")
        self.assertTrue(self.vis("#l") and self.vis("#d"))
