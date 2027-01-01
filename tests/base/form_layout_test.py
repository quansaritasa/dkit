"""Form spacing holds on a wide viewport, and every kit stylesheet has balanced braces.

v0.9.38 shipped form.css with an unclosed @media (max-width: 37.5rem), so every rule after it applied
only on narrow screens: no .k-form row gap and in-flow hints on desktop.

Run: cd tests && python3 -m unittest base.form_layout_test   (needs playwright)
"""
import re
import unittest
from pathlib import Path

from kitpage import KitPage

CSS = Path(__file__).resolve().parents[2] / "web" / "css"
FORM = """() => {
  document.body.innerHTML = '<form class="k-form"><label class="k-field"><span class="k-field-label">A</span><input class="k-input"><span class="k-field-hint">h</span></label><div>b</div></form>';
  const f = document.querySelector('.k-form'), h = document.querySelector('.k-field-hint');
  return { gap: parseFloat(getComputedStyle(f).rowGap) || 0, hint: getComputedStyle(h).position };
}"""


class BracesBalanced(unittest.TestCase):
    def test_every_stylesheet_balances(self):
        for p in sorted(CSS.rglob("*.css")):
            text = re.sub(r"/\*.*?\*/", "", p.read_text(encoding="utf-8"), flags=re.S)
            with self.subTest(file=str(p.relative_to(CSS))):
                self.assertEqual(text.count("{"), text.count("}"))


class FormOnWideViewport(KitPage):
    def test_row_gap_and_hint_placement_at_1280(self):
        self.page.set_viewport_size({"width": 1280, "height": 800})
        got = self.page.evaluate(FORM)
        self.assertGreater(got["gap"], 0, "k-form lost its row gap on a wide viewport")
        self.assertEqual(got["hint"], "absolute", "field hint is in flow on a wide viewport")


if __name__ == "__main__":
    unittest.main()
