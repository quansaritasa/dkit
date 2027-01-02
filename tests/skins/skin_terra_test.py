"""Terra-only looks and WCAG AA contrast. Generic skin rules (scope, units, imports) are in skins_test.py. Static.

Run: cd tests && python3 -m unittest skin_terra_test
"""
import re
import unittest

from skincss import ratio as contrast, rgb as resolve, scope, skin_tokens

SCOPE = scope("terra")
CSS, TOKENS = skin_tokens("terra")


def rgb(value, mode):
    return resolve(value, mode, TOKENS)


def ratio(fg, bg, mode):
    """Contrast of two token values (not names) over --k-surface."""
    return contrast({**TOKENS, "fg": fg, "bg": bg}, "fg", "bg", mode)


class SkinTerra(unittest.TestCase):
    def test_periwinkle_accent_terracotta_roof(self):
        self.assertEqual(TOKENS["--k-accent"].strip(), "var(--k-terra-c)")
        for mode in (0, 1):
            r, g, b, _ = rgb(TOKENS["--k-terra-c"], mode)
            self.assertTrue(b > g > r - 10 and b - r > 40, f"periwinkle accent in mode {mode}: {(r, g, b)}")
            r, g, b, _ = rgb(TOKENS["--k-terra-roof"], mode)
            self.assertTrue(r > g > b and r > 190, f"terracotta roof in mode {mode}: {(r, g, b)}")

    def test_focus_is_gold_selection_periwinkle(self):
        self.assertEqual(TOKENS["--k-focus-color"].strip(), "var(--k-terra-gold)")
        self.assertIn("var(--k-terra-gold)", TOKENS["--k-fx-focus"])
        self.assertIn("var(--k-terra-peri-soft)", TOKENS["--k-nav-sel-bg"])
        self.assertIn("var(--k-terra-gold)", TOKENS["--k-nav-sel-sh"])
        for sel in (r"\.k-btn:focus-visible", r'\.k-tab\[aria-selected="true"\]', r":is\(\.k-input[^{]*:is\(:focus"):
            m = re.search(SCOPE.replace("[", r"\[").replace("]", r"\]") + r" [^\n{]*" + sel + r"[^{]*\{([^}]*)\}", CSS)
            self.assertTrue(m, sel)
            self.assertIn("var(--k-terra-gold)", m.group(1), sel)

    def test_card_double_line_trim(self):
        m = re.search(re.escape(SCOPE) + r" :is\(\.k-card,[^{]*\{([^}]*)\}", CSS)
        self.assertTrue(m, "card rule")
        self.assertIn("border-color: var(--k-terra-cream)", m.group(1))
        shadow = re.search(r"box-shadow:([^;}]*)", m.group(1)).group(1)
        self.assertGreaterEqual(len(re.findall(r"inset 0 0 0 [12]px", shadow)), 2, "two trim lines")

    def test_card_head_band_with_roof_line(self):
        m = re.search(re.escape(SCOPE) + r" \.k-card-head \{([^}]*)\}", CSS)
        self.assertTrue(m, "card head rule")
        self.assertEqual(TOKENS["--k-thead-bg"].strip(), "var(--k-terra-wall)")
        self.assertIn("inset 0 .25rem 0 var(--k-terra-roof)", m.group(1), "terracotta roof line")
        for mode in (0, 1):  # band label stays readable on the periwinkle wall
            self.assertGreaterEqual(ratio(TOKENS["--k-thead-c"], TOKENS["--k-thead-bg"], mode), 4.5, f"band label mode {mode}")

    def test_tapered_corners_do_not_clip(self):
        self.assertEqual(TOKENS["--k-clip"].strip(), "none")
        self.assertNotRegex(CSS, r"clip-path:\s*(?!none)(?!var\(--k-clip\))", "no own clip-path")
        self.assertRegex(TOKENS["--k-r"].strip(), r"^\S+ \S+ \S+ \S+$", "four-value (tapered) radius")

    def test_contrast_aa(self):
        pairs = {
            "body text": ("--k-text", "--k-bg"),
            "muted text": ("--k-muted", "--k-surface"),
            "primary label": ("--k-on-accent", "--k-accent"),
            "selected tab": ("--k-nav-sel-c", "--k-nav-sel-bg"),
            "table header": ("--k-thead-c", "--k-thead-bg"),
            "heading": ("--k-ink", "--k-surface"),
        }
        for mode, theme in ((0, "light"), (1, "dark")):
            for name, (fg, bg) in pairs.items():
                r = ratio(TOKENS[fg], TOKENS[bg], mode)
                self.assertGreaterEqual(r, 4.5, f"{name} in {theme}: {r:.2f}")


if __name__ == "__main__":
    unittest.main()
