"""Guard: .k-btn sets its border with plain longhands and appearance: none, so the browser's default button border
(2px outset in WebKit) can never show through, even if a var() in the declaration fails. Static, no browser.

Run: cd tests && python3 -m unittest btn_border_test
"""
import re
import unittest

from kitpage import WEB


class BtnBorder(unittest.TestCase):
    def test_longhands_and_appearance(self):
        css = (WEB / "css" / "controls.css").read_text(encoding="utf-8")
        body = re.search(r"^\.k-btn \{(.*?)\n\}", css, re.S | re.M).group(1)
        self.assertIn("appearance: none", body)
        self.assertIn("border-style: solid", body)
        self.assertRegex(body, r"border-width: var\(--k-bw, 1px\)")
        self.assertNotRegex(body, r"(?<![\w-])border: var\(")


if __name__ == "__main__":
    unittest.main()
