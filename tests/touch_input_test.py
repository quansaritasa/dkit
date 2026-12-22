"""touch inputs: under (pointer: coarse) every text field is 16px, so iOS Safari does not zoom in on focus.

Run: cd tests && python3 -m unittest touch_input_test   (reads CSS only; no browser needed)
"""
import re
import unittest
from pathlib import Path

BASE = (Path(__file__).resolve().parent.parent / "web" / "css" / "base.css").read_text(encoding="utf-8")
BLOCK = re.search(r"@media \(pointer: coarse\)\s*\{(.*?)\n\}", BASE, re.S)


class TouchInput(unittest.TestCase):
    def test_rule_exists(self):
        self.assertIsNotNone(BLOCK, "@media (pointer: coarse) rule missing from base.css")

    def test_floor_is_real_16px(self):
        # px, not rem: html[data-os="mac"] scales the root to 87.5%, which would put 1rem at 14px
        self.assertRegex(BLOCK.group(1), r"font-size:\s*16px\s*!important")

    def test_covers_every_text_field(self):
        sel = BLOCK.group(1)
        for want in ("textarea", "select", "[contenteditable]", "input:not("):
            self.assertIn(want, sel)

    def test_leaves_non_text_inputs_alone(self):
        sel = BLOCK.group(1)
        for kind in ("checkbox", "radio", "range", "color", "file", "button", "submit", "hidden"):
            self.assertIn('[type="%s"]' % kind, sel, "%s must be excluded" % kind)


if __name__ == "__main__":
    unittest.main()


try:
    from kitpage import KitPage
except ImportError:  # playwright missing: the CSS checks above still run
    KitPage = None

FIELDS = """<input id="text" class="k-input k-input-sm"><textarea id="area" class="k-textarea"></textarea>
<select id="sel" class="k-select"><option>a</option></select><div id="edit" contenteditable></div>
<input id="box" type="checkbox">"""


if KitPage:
    class TouchInputPage(KitPage):
        """Computed sizes in a real browser: 16px with a touch screen, the kit size with a mouse."""

        def sizes(self, page):
            page.evaluate("html => document.body.innerHTML = html", FIELDS)
            return page.evaluate("""() => Object.fromEntries(['text', 'area', 'sel', 'edit', 'box'].map(id =>
                [id, getComputedStyle(document.getElementById(id)).fontSize]))""")

        def test_touch_screen_gets_16px(self):
            ctx = self.browser.new_context(viewport={"width": 390, "height": 800}, is_mobile=True, has_touch=True)
            try:
                page = ctx.new_page()
                page.goto(self.url)
                got = self.sizes(page)
            finally:
                ctx.close()
            for id in ("text", "area", "sel", "edit"):
                self.assertEqual(got[id], "16px", "%s on a touch screen" % id)
            self.assertNotEqual(got["box"], "16px", "a checkbox is not a text field")

        def test_mouse_keeps_kit_size(self):
            got = self.sizes(self.page)
            self.assertNotEqual(got["text"], "16px", "desktop inputs must keep the kit size")
