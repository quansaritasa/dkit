"""k-toolbar: one row that scrolls instead of wrapping, and arrow keys move focus between its controls.

Run: cd tests && python3 -m unittest toolbar_test   (needs playwright)
"""
from kitpage import KitPage

BAR = """
<div id="bar" class="k-toolbar" role="toolbar" aria-label="t" style="width:240px">
  <button id="a" class="k-btn k-btn-sm">Alpha</button>
  <button id="b" class="k-btn k-btn-sm" disabled>Bravo</button>
  <span class="k-toolbar-sep"></span>
  <button id="c" class="k-btn k-btn-sm" hidden>Charlie</button>
  <input id="f" class="k-input k-input-sm" value="text">
  <button id="d" class="k-btn k-btn-sm">Delta</button>
  <button id="e" class="k-btn k-btn-sm k-toolbar-end">Echo</button>
  <input id="s" class="k-switch" type="checkbox" aria-label="s">
</div>"""


class Toolbar(KitPage):
    def setUp(self):
        super().setUp()
        self.page.set_content(f'<!doctype html><html data-os="linux"><link rel="stylesheet" href="{self.url}kit/kit.css"><body>{BAR}<script type="module" src="{self.url}kit/kit.js"></script></body>')
        self.page.wait_for_function("getComputedStyle(document.getElementById('bar')).display === 'flex'")
        self.page.wait_for_timeout(100)

    def focused(self):
        return self.page.evaluate("document.activeElement.id")

    def test_one_row_that_scrolls(self):
        tops = self.page.evaluate("[...document.querySelectorAll('#bar > :not([hidden])')].map(n => n.getBoundingClientRect().top)")
        self.assertLessEqual(max(tops) - min(tops), 8, "toolbar wrapped")
        sw, cw = self.page.evaluate("[bar.scrollWidth, bar.clientWidth]")
        self.assertGreater(sw, cw, "narrow toolbar should overflow sideways")
        self.assertEqual(self.page.evaluate("getComputedStyle(bar).overflowX"), "auto")

    def test_arrows_skip_disabled_hidden_and_wrap(self):
        self.page.focus("#a")
        self.page.keyboard.press("ArrowRight")
        self.assertEqual(self.focused(), "f", "disabled and hidden controls are skipped")
        self.page.focus("#d")
        for want in ("e", "s", "a"):
            self.page.keyboard.press("ArrowRight")
            self.assertEqual(self.focused(), want)
        self.page.keyboard.press("ArrowLeft")
        self.assertEqual(self.focused(), "s", "Left wraps to the end")
        self.page.keyboard.press("Home")
        self.assertEqual(self.focused(), "a")
        self.page.keyboard.press("End")
        self.assertEqual(self.focused(), "s")

    def test_text_field_keeps_its_arrows(self):
        self.page.focus("#f")
        self.page.keyboard.press("ArrowRight")
        self.assertEqual(self.focused(), "f")


if __name__ == "__main__":
    import unittest
    unittest.main()
