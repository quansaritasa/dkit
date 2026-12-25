"""icon: every named glyph draws something, and undo is not a copy of refresh.

Run: python -m unittest discover -s tests -p icon_test.py   (needs playwright; no Go needed)
"""
import unittest

from kitpage import KitPage

SVG = """async (name) => { const kit = await import('/kit/kit.js'); return kit.icon(name).innerHTML; }"""


class Icon(KitPage):
    def test_undo_differs_from_refresh(self):
        undo, refresh = self.page.evaluate(SVG, "undo"), self.page.evaluate(SVG, "refresh")
        self.assertIn("<path", undo)
        self.assertNotEqual(undo, refresh)

    def test_every_name_draws(self):
        names = self.page.evaluate("async () => (await import('/kit/kit.js')).iconNames")
        self.assertIn("undo", names)
        for n in names:
            self.assertRegex(self.page.evaluate(SVG, n), r"<(path|rect|circle)", n)


if __name__ == "__main__":
    unittest.main()
