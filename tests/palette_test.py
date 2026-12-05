"""palette: filter, arrows/Enter/Esc, recent order, mod+k reopen.

Run: cd tests && python3 -m unittest palette_test   (needs playwright; no Go needed)
"""
import unittest

from kitpage import KitPage

MOUNT = """async () => {
  const kit = await import('/kit/kit.js');
  window.kit = kit; window.hits = []; localStorage.clear();
  window.items = ['Open file', 'Save file', 'Close tab'].map((l, i) => ({ id: 'i' + i, label: l, run: () => hits.push(l) }));
  window.res = 'pending';
  window.open = () => { res = 'pending'; kit.palette({ items }).then((v) => { res = v && v.id; }); };
  open();
}"""


class Palette(KitPage):
    def setUp(self):
        super().setUp()
        self.page.evaluate(MOUNT)
        self.mod = "Meta" if self.page.evaluate("/mac|iphone|ipad/i.test(navigator.platform)") else "Control"

    def labels(self):
        return self.page.evaluate("[...document.querySelectorAll('.k-palette .k-menu-item')].map(x => x.textContent)")

    def test_filter_and_enter(self):
        self.page.keyboard.type("sv")
        self.assertEqual(self.labels(), ["Save file"])
        self.page.keyboard.press("Enter")
        self.assertEqual(self.page.evaluate("res"), "i1")
        self.assertEqual(self.page.evaluate("hits"), ["Save file"])
        self.assertEqual(self.page.locator(".k-palette").count(), 0)

    def test_arrows_wrap(self):
        self.page.keyboard.press("ArrowUp")
        self.page.keyboard.press("Enter")
        self.assertEqual(self.page.evaluate("res"), "i2")

    def test_escape_null(self):
        self.page.keyboard.press("Escape")
        self.assertIsNone(self.page.evaluate("res"))
        self.assertEqual(self.page.evaluate("hits"), [])

    def test_recent_first_and_reopen(self):
        self.page.keyboard.press("ArrowDown")
        self.page.keyboard.press("ArrowDown")
        self.page.keyboard.press("Enter")
        self.page.keyboard.press(self.mod + "+k")
        self.page.wait_for_selector(".k-palette")
        self.assertEqual(self.labels()[0], "Close tab")


if __name__ == "__main__":
    unittest.main()
