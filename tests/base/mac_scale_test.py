"""mac scale: html[data-os="mac"] keeps the 87.5% root and sets the spacing-only factor --k-sk (and so --k-s-1..6) to 1/.875.

Run: cd tests && python3 -m unittest mac_scale_test   (reads CSS only; no browser needed)
"""
import re
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2] / "web" / "css"
TOKENS = (ROOT / "tokens.css").read_text(encoding="utf-8")
BASE = (ROOT / "base.css").read_text(encoding="utf-8")
BLOCK = re.search(r'html\[data-os="mac"\]\s*\{(.*?)\}', BASE, re.S)
assert BLOCK is not None, 'html[data-os="mac"] rule missing from base.css'
SPACING = BLOCK.group(1)


def rem(text, name):
    m = re.search(r"%s:\s*([\d.]+)rem" % re.escape(name), text)
    return float(m.group(1)) if m else float("nan")


class MacScale(unittest.TestCase):
    def test_root_is_87_5_percent(self):
        self.assertIn("font-size: 87.5%", SPACING)

    def test_spacing_factor_compensates_for_the_root_scale(self):
        m = re.search(r"--k-sk:\s*([\d.]+)", SPACING)
        self.assertIsNotNone(m, "--k-sk missing from the mac rule")
        self.assertAlmostEqual(float(m.group(1)) * 0.875, 1, places=5, msg="--k-sk does not offset the root")
        self.assertNotIn("--k-unit", SPACING, "mac must not retype the grid unit")


if __name__ == "__main__":
    unittest.main()
