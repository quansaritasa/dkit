"""kit.odometer: digit columns, trend direction, 1-20 clamp, reduced-motion snap, tabular numerals, gallery entry.

Run: cd tests && python3 -m unittest odometer_test   (needs playwright; no Go needed)
"""
import unittest

from kitpage import WEB, KitPage

ROOT = WEB.parent
SETUP = """() => { document.body.innerHTML = '<div id="b"></div>';
  return import('/kit/kit.js').then(k => { window.kit = k; window.o = k.odometer('#b', { value: 199, columns: 4 }); }); }"""
DIGITS = "() => [...document.querySelectorAll('.k-odo-strip')].map(s => s.style.getPropertyValue('--k-odo-i')).join('')"


class Odometer(KitPage):
    def setUp(self):
        super().setUp()
        self.page.evaluate(SETUP)

    def test_columns_and_rest(self):
        self.assertEqual(self.page.locator(".k-odo-col").count(), 4)
        self.assertEqual(self.page.evaluate(DIGITS), "0199")
        self.assertEqual(self.page.get_attribute(".k-odo", "aria-label"), "199")

    def test_columns_clamped_1_to_20(self):
        self.page.evaluate("o.setColumns(99)")
        self.assertEqual(self.page.locator(".k-odo-col").count(), 20)
        self.page.evaluate("o.setColumns(0)")
        self.assertEqual(self.page.locator(".k-odo-col").count(), 1)
        self.assertEqual(self.page.evaluate("o.current"), 9)  # 199 clamps to the one column's max

    def test_trend_follows_value(self):
        self.page.evaluate("o.set(250)")
        self.assertEqual(self.page.get_attribute(".k-odo", "data-trend"), "up")
        self.assertEqual(self.page.evaluate(DIGITS), "0250")
        self.page.evaluate("o.set(7)")
        self.assertEqual(self.page.get_attribute(".k-odo", "data-trend"), "down")
        self.assertEqual(self.page.evaluate(DIGITS), "0007")

    def test_rolls_by_spring_in_trend_direction(self):
        self.page.evaluate("o.set(200)")  # 199 -> 200: every changed column climbs, 9 wraps into the second run
        n = self.page.evaluate("document.getAnimations().length")
        self.assertEqual(n, 3)
        frames = "() => [...document.querySelectorAll('.k-odo-strip')].filter(s => s.getAnimations().length).map(s => s.getAnimations()[0].effect.getKeyframes().map(k => k.transform))"
        for kf in self.page.evaluate(frames):
            self.assertEqual(len(kf), 4)  # start, overshoot, settle, end
        self.page.evaluate("o.set(199)")  # falling: starts in the second run and drops
        first = self.page.evaluate("document.querySelector('.k-odo-col:last-child .k-odo-strip').getAnimations()[0].effect.getKeyframes()[0].transform")
        self.assertIn("-10", first.replace(" ", ""))

    def test_reduced_motion_snaps(self):
        self.page.emulate_media(reduced_motion="reduce")
        self.page.evaluate("o.set(5000)")
        self.assertEqual(self.page.evaluate("document.getAnimations().length"), 0)
        self.assertEqual(self.page.evaluate(DIGITS), "5000")

    def test_tabular_numerals(self):
        self.assertEqual(self.page.evaluate("getComputedStyle(document.querySelector('.k-odo')).fontVariantNumeric"), "tabular-nums")

    def test_gallery_entry(self):
        html = (ROOT / "templates/wails/web/gallery.html").read_text(encoding="utf-8")
        self.assertIn('id="odometer-demo"', html)


if __name__ == "__main__":
    unittest.main()
