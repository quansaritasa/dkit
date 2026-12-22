"""Light themes draw panel edges (--k-line) at >= 1.4:1 against both the page (--k-bg) and the surface (--k-surface),
so cards, fields and table rows keep a visible edge. Static: reads tokens.css.

Run: cd tests && python3 -m unittest theme_line_test
"""
import re
import unittest

from skincss import CSS

TOKENS = (CSS / "tokens.css").read_text(encoding="utf-8")
MIN = 1.4


def lum(h):
    c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    c = [x / 12.92 if x <= .04045 else ((x + .055) / 1.055) ** 2.4 for x in c]
    return .2126 * c[0] + .7152 * c[1] + .0722 * c[2]


def ratio(a, b):
    lo, hi = sorted((lum(a), lum(b)))
    return (hi + .05) / (lo + .05)


def themes():
    """{theme: {token: hex}} for every [data-theme] block that sets its own bg, surface and line."""
    out = {}
    for sel, body in re.findall(r"^([^{\n]*\[data-theme=\"\w+\"\][^{]*)\{(.*?)\n\}", TOKENS, re.S | re.M):
        name = re.search(r'\[data-theme="(\w+)"\]', sel).group(1)
        vals = dict(re.findall(r"(--k-(?:bg|surface|line)):\s*#([0-9a-fA-F]{6})\b", body))
        if len(vals) == 3:
            out[name] = vals
    return out


class ThemeLine(unittest.TestCase):
    def test_light_theme_edges_visible(self):
        light = {n: v for n, v in themes().items() if lum(v["--k-surface"]) > .5}
        self.assertGreaterEqual(len(light), 6, sorted(light))
        for name, v in light.items():
            for under in ("--k-bg", "--k-surface"):
                with self.subTest(theme=name, on=under):
                    self.assertGreaterEqual(ratio(v["--k-line"], v[under]), MIN, f"{name}: --k-line on {under}")


if __name__ == "__main__":
    unittest.main()
