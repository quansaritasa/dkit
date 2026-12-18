"""On macOS the root is 87.5%, yet spacing tokens --k-s-1..6 must still resolve to their Windows pixel size.

    python3 -m unittest discover -s tests -p "mac_spacing_test.py"
"""
import unittest

from kitpage import KitPage

PIXELS = """() => {
  const read = os => {
    if (os) document.documentElement.dataset.os = os; else delete document.documentElement.dataset.os;
    const probe = document.createElement('div');
    document.body.appendChild(probe);
    const out = [1, 2, 3, 4, 5, 6].map(n => {
      probe.style.width = `var(--k-s-${n})`;
      return probe.getBoundingClientRect().width;
    });
    probe.remove();
    return out;
  };
  return [read(''), read('mac')];
}"""


class MacSpacing(KitPage):
    def test_gaps_keep_windows_pixels(self):
        win, mac = self.page.evaluate(PIXELS)
        for i, (w, m) in enumerate(zip(win, mac), 1):
            with self.subTest(token="--k-s-%d" % i):
                self.assertAlmostEqual(w, m, delta=0.1)

    def test_root_font_stays_87_5_percent(self):
        self.page.evaluate("() => { document.documentElement.dataset.os = 'mac' }")
        self.assertEqual(self.page.evaluate("() => getComputedStyle(document.documentElement).fontSize"), "14px")


if __name__ == "__main__":
    unittest.main()
