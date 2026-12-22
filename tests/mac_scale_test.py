"""mac scale: html[data-os="mac"] keeps the 87.5% root and scales --k-s-1..6 by 1/.875.

Run: cd tests && python3 -m unittest mac_scale_test   (reads CSS only; no browser needed)
"""
import re
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent / "web" / "css"
TOKENS = (ROOT / "tokens.css").read_text(encoding="utf-8")
BASE = (ROOT / "base.css").read_text(encoding="utf-8")
BLOCK = re.search(r'html\[data-os="mac"\]\s*\{(.*?)\}', BASE, re.S)
assert BLOCK is not None, 'html[data-os="mac"] rule missing from base.css'
SPACING = BLOCK.group(1)
STEPS = range(1, 7)


def rem(text, name):
    m = re.search(r"%s:\s*([\d.]+)rem" % re.escape(name), text)
    return float(m.group(1)) if m else float("nan")


class MacScale(unittest.TestCase):
    def test_root_is_87_5_percent(self):
        self.assertIn("font-size: 87.5%", SPACING)

    def test_spacing_tokens_compensate_for_the_root_scale(self):
        for i in STEPS:
            base = rem(TOKENS, "--k-s-%d" % i)
            mac = rem(SPACING, "--k-s-%d" % i)
            self.assertIsNotNone(mac, "--k-s-%d missing from the mac rule" % i)
            self.assertAlmostEqual(mac, base / 0.875, places=5, msg="--k-s-%d is not scaled" % i)
            self.assertAlmostEqual(mac * 0.875, base, places=5, msg="--k-s-%d pixel size differs" % i)


if __name__ == "__main__":
    unittest.main()
