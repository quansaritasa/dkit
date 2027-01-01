"""dialog({ movable, resizable }) and windowize on page markup: drag by the title, size by the corner grip, max/restore toggle.

Run: cd tests && python3 -m unittest dialogwin_test   (needs playwright; no Go needed)
"""
import unittest

from kitpage import KitPage

OPEN = """async () => {
  const kit = await import('/kit/kit.js');
  kit.dialog({ title: 'T', body: 'hello', size: 'lg', movable: true });
}"""


class DialogWin(KitPage):
    def test_move_and_maximize(self):
        self.page.evaluate(OPEN)
        d = self.page.locator("dialog.k-dialog-win[open]")
        d.wait_for()
        d.evaluate("e => Promise.all(e.getAnimations().map(a => a.finished))")  # k-pop scales the box while it runs
        g = self.page.locator(".k-dialog .k-win-title").bounding_box()
        before = d.bounding_box()
        self.page.mouse.move(g["x"] + 10, g["y"] + 5)
        self.page.mouse.down()
        self.page.mouse.move(g["x"] + 70, g["y"] + 45, steps=4)
        self.page.mouse.up()
        after = d.bounding_box()
        self.assertAlmostEqual(after["x"] - before["x"], 60, delta=2)
        self.assertAlmostEqual(after["y"] - before["y"], 40, delta=2)
        # The offset is the dialog's own translate, not an inherited custom property: one restyles the whole body per move (lag on a big body).
        self.assertEqual(d.evaluate("e => [e.style.cssText.includes('--'), e.style.translate]"), [False, "60px 40px"])
        self.page.locator(".k-dialog .k-win-head [aria-label=Maximize]").click()
        self.assertTrue(d.evaluate("e => e.classList.contains('k-dialog-max')"))
        big = d.bounding_box()
        self.assertGreater(big["width"], before["width"])
        self.page.locator(".k-dialog .k-win-head [aria-label=Restore]").click()
        self.assertAlmostEqual(d.bounding_box()["x"], after["x"], delta=2)

    def drag(self, box, dx, dy):
        self.page.mouse.move(box["x"] + box["width"] / 2, box["y"] + box["height"] / 2)
        self.page.mouse.down()
        self.page.mouse.move(box["x"] + box["width"] / 2 + dx, box["y"] + box["height"] / 2 + dy, steps=4)
        self.page.mouse.up()

    def test_resize_keeps_top_left(self):
        self.page.evaluate("""async () => {
          const kit = await import('/kit/kit.js');
          kit.dialog({ title: 'T', body: 'hello', resizable: true });
        }""")
        d = self.page.locator("dialog.k-dialog-resize[open]")
        d.wait_for()
        d.evaluate("e => Promise.all(e.getAnimations().map(a => a.finished))")
        before = d.bounding_box()
        self.drag(self.page.locator(".k-dialog-grip").bounding_box(), 80, 50)
        after = d.bounding_box()
        self.assertAlmostEqual(after["width"] - before["width"], 80, delta=2)
        self.assertAlmostEqual(after["height"] - before["height"], 50, delta=2)
        self.assertAlmostEqual(after["x"], before["x"], delta=2)  # a centred box would grow both ways; the corner must follow the pointer
        self.assertAlmostEqual(after["y"], before["y"], delta=2)

    def test_windowize_page_markup(self):
        # A page's own static popup: a box centred in a flex overlay, not a <dialog>.
        self.page.evaluate("""async () => {
          const kit = await import('/kit/kit.js');
          document.body.insertAdjacentHTML('beforeend', '<div id="ov" style="position:fixed;inset:0;display:flex;align-items:center;justify-content:center"><style>#bx{width:300px;height:200px;background:#fff}</style><div id="bx"><div id="hd">Settings</div><div class="k-dialog-body">x</div></div></div>');
          kit.windowize(document.getElementById('bx'), document.getElementById('hd'), { resize: true });
        }""")
        bx = self.page.locator("#bx")
        start = bx.bounding_box()
        self.drag(self.page.locator("#hd").bounding_box(), 30, 20)
        moved = bx.bounding_box()
        self.assertAlmostEqual(moved["x"] - start["x"], 30, delta=2)
        self.assertAlmostEqual(moved["y"] - start["y"], 20, delta=2)
        self.drag(self.page.locator("#bx .k-dialog-grip").bounding_box(), 60, 40)
        sized = bx.bounding_box()
        self.assertAlmostEqual(sized["width"] - moved["width"], 60, delta=2)
        self.assertAlmostEqual(sized["x"], moved["x"], delta=2)
        self.assertAlmostEqual(sized["y"], moved["y"], delta=2)
        # The page can put it back: the offset and size live only in the inline style.
        bx.evaluate("e => { e.style.translate = e.style.width = e.style.height = ''; }")
        self.drag(self.page.locator("#hd").bounding_box(), 10, 10)
        self.assertAlmostEqual(bx.bounding_box()["x"] - start["x"], 10, delta=2)


if __name__ == "__main__":
    unittest.main()
