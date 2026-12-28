"""kit.tiles grips: ARIA, arrow / Home / End keys, drag with minSize clamps, RTL, destroy.

Run: cd tests && python3 -m unittest widgets.tiles.grip_test   (needs playwright)
"""
from kitpage import KitPage

MOUNT = """async ([layout, dir]) => {
  const kit = await import('/kit/kit.js');
  document.body.innerHTML = '<div id="t" style="width:800px;height:400px"></div>';
  const root = document.getElementById('t'); root.dir = dir;
  window.events = [];
  root.addEventListener('change', (e) => events.push(e.detail));
  window.t = kit.tiles(root, { layout, minSize: 6 });
}"""
ROW = {"dir": "row", "children": [{"id": "a"}, {"id": "b"}]}
COL = {"dir": "col", "children": [{"id": "a"}, {"id": "b"}]}


class TilesGrip(KitPage):
    def mount(self, layout=ROW, dir="ltr"):
        self.page.set_viewport_size({"width": 1100, "height": 700})
        self.page.goto(self.url)
        self.page.evaluate(MOUNT, [layout, dir])

    def a(self, sel="[data-tile-id=a]"):
        return self.page.locator(sel).bounding_box()

    def now(self):
        return int(self.page.get_attribute(".k-tiles-grip", "aria-valuenow"))

    def press(self, key):
        self.page.focus(".k-tiles-grip")
        self.page.keyboard.press(key)

    def drag(self, dx=0, dy=0):
        b = self.page.locator(".k-tiles-grip").bounding_box()
        x, y = b["x"] + b["width"] / 2, b["y"] + b["height"] / 2
        self.page.mouse.move(x, y); self.page.mouse.down(); self.page.mouse.move(x + dx, y + dy, steps=6); self.page.mouse.up()

    def test_aria(self):
        self.mount()
        g = self.page.locator(".k-tiles-grip")
        self.assertEqual(g.get_attribute("role"), "separator")
        self.assertEqual(g.get_attribute("aria-orientation"), "vertical")
        self.assertEqual(g.get_attribute("tabindex"), "0")
        self.assertTrue(g.get_attribute("aria-label"))
        self.assertEqual((self.now(), g.get_attribute("aria-valuemin"), g.get_attribute("aria-valuemax")), (50, "12", "88"))
        self.mount(COL)
        self.assertEqual(self.page.get_attribute(".k-tiles-grip", "aria-orientation"), "horizontal")

    def test_arrows_nudge_one_rem(self):
        self.mount()
        w = self.a()["width"]
        self.press("ArrowRight")
        self.assertAlmostEqual(self.a()["width"], w + 16, delta=1)
        self.press("ArrowLeft"); self.press("ArrowLeft")
        self.assertAlmostEqual(self.a()["width"], w - 16, delta=1)
        self.assertEqual(len(self.page.evaluate("events")), 3)

    def test_col_arrows_and_ignored_axis(self):
        self.mount(COL)
        h = self.a()["height"]
        self.press("ArrowDown")
        self.assertAlmostEqual(self.a()["height"], h + 16, delta=1)
        self.press("ArrowLeft")
        self.assertEqual(len(self.page.evaluate("events")), 1)

    def test_home_end_jump_to_limits(self):
        self.mount()
        self.press("Home")
        self.assertAlmostEqual(self.a()["width"], 96, delta=1)  # 6rem
        self.assertEqual(self.now(), 12)
        self.press("End")
        self.assertAlmostEqual(self.a("[data-tile-id=b]")["width"], 96, delta=1)

    def test_drag_moves_and_fires_once(self):
        self.mount()
        w = self.a()["width"]
        self.drag(dx=100)
        self.assertAlmostEqual(self.a()["width"], w + 100, delta=2)
        self.assertEqual(len(self.page.evaluate("events")), 1)
        self.assertIsNone(self.page.get_attribute("#t", "data-resizing"))

    def test_drag_clamps_at_min_size(self):
        self.mount()
        self.drag(dx=-2000)
        self.assertAlmostEqual(self.a()["width"], 96, delta=1)
        self.drag(dx=2000)
        self.assertAlmostEqual(self.a("[data-tile-id=b]")["width"], 96, delta=1)

    def test_resizing_flag_while_dragging(self):
        self.mount()
        b = self.page.locator(".k-tiles-grip").bounding_box()
        self.page.mouse.move(b["x"] + 2, b["y"] + 20); self.page.mouse.down(); self.page.mouse.move(b["x"] + 30, b["y"] + 20)
        self.assertIsNotNone(self.page.get_attribute("#t", "data-resizing"))
        self.page.mouse.up()

    def test_rtl_flips_keys_and_drag(self):
        self.mount(dir="rtl")
        self.assertGreater(self.a("[data-tile-id=a]")["x"], self.a("[data-tile-id=b]")["x"])
        w = self.a()["width"]
        self.press("ArrowLeft")
        self.assertAlmostEqual(self.a()["width"], w + 16, delta=1)
        self.drag(dx=-40)
        self.assertAlmostEqual(self.a()["width"], w + 16 + 40, delta=2)

    def test_destroy_removes_listeners_and_classes(self):
        self.mount()
        self.page.evaluate("t.destroy()")
        self.assertEqual(self.page.evaluate("document.getElementById('t').className"), "")
        self.assertEqual(self.page.locator(".k-tiles-grip").count(), 0)
        self.page.evaluate("document.getElementById('t').innerHTML = '<div class=\"k-tiles-grip\" tabindex=\"0\"></div>'")
        self.page.focus(".k-tiles-grip"); self.page.keyboard.press("ArrowRight")
        self.assertEqual(len(self.page.evaluate("events")), 0)
