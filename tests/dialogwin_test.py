"""dialog({ movable }): drag by the title, max/restore toggle.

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


if __name__ == "__main__":
    unittest.main()
