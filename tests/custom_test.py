"""kit.custom (css/custom.css): user overrides win over every skin and theme, persist, and reset cleanly.

Run: cd tests && python3 -m unittest custom_test   (needs playwright)
"""
import unittest

from kitpage import KitPage

SET = "v => import('/kit/kit.js').then(k => k.custom.set(v))"
READ = """() => { const h = document.documentElement, s = getComputedStyle(h);
  return { attr: h.dataset.kCustom || '', accent: s.getPropertyValue('--k-accent').trim(), geo: s.getPropertyValue('--k-geo-c').trim(),
           bw: getComputedStyle(document.querySelector('.k-btn')).borderTopWidth, head: getComputedStyle(document.querySelector('.k-h2')).color } }"""


class Custom(KitPage):
    def setUp(self):
        super().setUp()
        self.page.evaluate("() => { localStorage.removeItem('kit-custom'); document.body.innerHTML = '<h2 class=\"k-h2\">T</h2><button class=\"k-btn\">B</button>' }")

    def test_beats_every_skin(self):
        for skin in ("", "geo", "soft", "dense", "ink", "wire"):
            with self.subTest(skin=skin or "classic"):
                self.page.evaluate("s => s ? document.documentElement.dataset.skin = s : delete document.documentElement.dataset.skin", skin)
                self.page.evaluate(SET, {"accent": "#e11d48", "bw": 3, "head": "#7c2d12"})
                got = self.page.evaluate(READ)
                self.assertEqual(got["accent"], "#e11d48")
                self.assertEqual(got["geo"], "#e11d48")
                self.assertEqual(got["bw"], "3px")
                self.assertEqual(got["head"], "rgb(124, 45, 18)")

    def test_saved_and_reset(self):
        self.page.evaluate(SET, {"accent": "#16a34a", "depth": 2, "bogus": 1})
        self.assertEqual(self.page.evaluate("JSON.parse(localStorage.getItem('kit-custom'))"), {"accent": "#16a34a", "depth": 2})
        self.assertIn("--k-u-depth: 2px;", self.page.evaluate("() => import('/kit/kit.js').then(k => k.custom.css())"))
        self.page.evaluate(SET, {"accent": None})
        self.assertEqual(self.page.evaluate(READ)["attr"], "depth")
        self.page.evaluate("() => import('/kit/kit.js').then(k => k.custom.reset())")
        self.assertEqual(self.page.evaluate("[document.documentElement.dataset.kCustom ?? '', document.documentElement.style.cssText, localStorage.getItem('kit-custom')]"), ["", "", None])


if __name__ == "__main__":
    unittest.main()
