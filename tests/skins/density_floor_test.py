"""--k-h-xs and --k-h-sm never compute under 24px in any skin or OS root size (WCAG 2.5.8 target size).

Run: cd tests && python3 -m unittest density_floor_test   (needs playwright)
"""
from kitpage import KitPage

SKINS = ("classic", "geo", "soft", "dense", "ink", "wire", "terra", "arcade", "league", "pixel")
PROBE = """() => { const p = document.createElement('div'); document.body.append(p);
  const out = ['--k-h-xs', '--k-h-sm'].map(t => { p.style.height = `var(${t})`; return parseFloat(getComputedStyle(p).height); });
  p.remove(); return out; }"""


class DensityFloor(KitPage):
    def test_floor_per_skin_and_os(self):
        for os_name in ("linux", "mac"):
            for skin in SKINS:
                with self.subTest(os=os_name, skin=skin):
                    self.page.evaluate("([o, s]) => { document.documentElement.dataset.os = o; document.documentElement.dataset.skin = s }", [os_name, skin])
                    for px in self.page.evaluate(PROBE):
                        self.assertGreaterEqual(px, 24)


if __name__ == "__main__":
    unittest.main()
