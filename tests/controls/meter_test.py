"""kit.meter: bar from value/min/max, warn/danger and low/high/optimum thresholds, data-k-* attributes, skin colours.

Run: cd tests && python3 -m unittest controls.meter_test   (needs playwright; no Go needed)
"""
import unittest

from kitpage import KitPage
from skincss import skins

SETUP = """() => { document.body.innerHTML = '<span id="m" class="k-meter"><span class="k-meter-h">x</span></span>';
  return import('/kit/kit.js').then(k => { window.kit = k; }); }"""
LEVEL = "(o) => kit.meter('#m', o)"


class Meter(KitPage):
    def setUp(self):
        super().setUp()
        self.page.evaluate(SETUP)

    def level(self, **o):
        return self.page.evaluate(LEVEL, o)

    def test_explicit_thresholds_rise(self):
        self.assertEqual(self.level(value=50, warn=70, danger=90), "success")
        self.assertEqual(self.level(value=70, warn=70, danger=90), "warn")
        self.assertEqual(self.level(value=95, warn=70, danger=90), "danger")
        self.assertIn("k-meter-danger", self.page.get_attribute("#m", "class"))
        self.assertNotIn("k-meter-warn", self.page.get_attribute("#m", "class"))

    def test_explicit_thresholds_fall(self):
        self.assertEqual(self.level(value=50, warn=30, danger=10), "success")
        self.assertEqual(self.level(value=20, warn=30, danger=10), "warn")
        self.assertEqual(self.level(value=5, warn=30, danger=10), "danger")

    def test_html_meter_model(self):
        self.assertEqual(self.level(value=10, low=30, high=60, optimum=0), "success")
        self.assertEqual(self.level(value=45, low=30, high=60, optimum=0), "warn")
        self.assertEqual(self.level(value=80, low=30, high=60, optimum=0), "danger")
        self.assertEqual(self.level(value=80, low=30, high=60, optimum=100), "success")
        self.assertEqual(self.level(value=10, low=30, high=60, optimum=100), "danger")
        self.assertEqual(self.level(value=45, low=30, high=60, optimum=45), "success")
        self.assertEqual(self.level(value=90, low=30, high=60, optimum=45), "warn")

    def test_bar_from_value_range(self):
        self.level(value=150, min=100, max=300)
        self.assertEqual(self.page.evaluate("document.getElementById('m').style.getPropertyValue('--k-pct')"), "25%")
        self.level(value=999)
        self.assertEqual(self.page.evaluate("document.getElementById('m').style.getPropertyValue('--k-pct')"), "100%")

    def test_no_threshold_leaves_class(self):
        self.page.evaluate("document.getElementById('m').className = 'k-meter k-meter-info'")
        self.assertIsNone(self.level(value=50))
        self.assertIn("k-meter-info", self.page.get_attribute("#m", "class"))

    def test_data_attributes(self):
        self.page.evaluate("""() => { const m = document.getElementById('m');
          m.dataset.kValue = '95'; m.dataset.kWarn = '70'; m.dataset.kDanger = '90'; }""")
        self.assertEqual(self.page.evaluate("kit.meter('#m')"), "danger")

    def test_fill_uses_status_colour_in_every_skin(self):
        probe = """(t) => { const e = document.createElement('i'); e.style.color = 'var(--k-' + t + ')'; document.body.append(e);
          const c = getComputedStyle(e).color; e.remove(); return c; }"""
        fill = "getComputedStyle(document.getElementById('m'), '::after').backgroundColor"
        for skin in ["", *skins()]:
            self.page.evaluate("(s) => { document.documentElement.dataset.skin = s; }", skin)
            for lvl, o in (("warn", dict(value=80, warn=70, danger=90)), ("danger", dict(value=95, warn=70, danger=90))):
                self.level(**o)
                with self.subTest(skin=skin, level=lvl):
                    self.assertEqual(self.page.evaluate(fill), self.page.evaluate(probe, lvl))


if __name__ == "__main__":
    unittest.main()
