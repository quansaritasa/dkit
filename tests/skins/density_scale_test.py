"""Computed --k-s-*, --k-fs-* and --k-h-* per skin: derived from --k-density (classic 1, dense .8), floors kept.

Run: cd tests && python3 -m unittest density_scale_test   (needs playwright)
"""
import unittest

from kitpage import KitPage

SKINS = ("classic", "geo", "soft", "dense", "ink", "wire", "terra", "arcade", "league", "pixel")
TOKENS = ["--k-s-%d" % i for i in range(1, 7)] + ["--k-fs-md", "--k-fs-lg", "--k-h", "--k-h-lg", "--k-h-xl"]
CLASSIC = dict(zip(TOKENS, [4, 8, 12, 16, 24, 32, 13, 15, 33.6, 40, 46.4]))
PROBE = """toks => { const p = document.createElement('div'); document.body.append(p);
  const out = {}; for (const t of toks) { p.style.height = `var(${t})`; out[t] = parseFloat(getComputedStyle(p).height); }
  p.remove(); return out; }"""


class DensityScale(KitPage):
    def px(self, skin, os="linux"):
        self.page.evaluate("([s, o]) => { document.documentElement.dataset.os = o; document.documentElement.dataset.skin = s }", [skin, os])
        return self.page.evaluate(PROBE, TOKENS)

    def test_classic_values_unchanged(self):
        for skin in ("classic", "geo", "soft", "ink", "wire"):
            got = self.px(skin)
            for t, want in CLASSIC.items():
                with self.subTest(skin=skin, token=t):
                    self.assertAlmostEqual(got[t], want, delta=.1)

    def test_dense_scales_by_density(self):
        got = self.px("dense")
        for i in range(1, 7):
            self.assertAlmostEqual(got["--k-s-%d" % i], CLASSIC["--k-s-%d" % i] * .8, delta=.1)
        for t in ("--k-h", "--k-h-lg", "--k-h-xl"):
            self.assertAlmostEqual(got[t], CLASSIC[t] * .8, delta=.1)
        self.assertLess(got["--k-fs-lg"], CLASSIC["--k-fs-lg"])
        self.assertGreater(got["--k-fs-lg"], CLASSIC["--k-fs-lg"] * .8)

    def test_dense_scales_mac_heights_too(self):
        # mac's own base heights (base.css) must still go through --k-density, not beat it from a higher layer.
        mac, dense = self.px("classic", "mac"), self.px("dense", "mac")
        self.assertAlmostEqual(mac["--k-h"], 28, delta=.1)
        for t in ("--k-h", "--k-h-lg", "--k-h-xl"):
            with self.subTest(token=t):
                self.assertAlmostEqual(dense[t], mac[t] * .8, delta=.1)


if __name__ == "__main__":
    unittest.main()
