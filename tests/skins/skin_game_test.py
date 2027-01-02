"""Game skins (arcade, league, pixel): each look's signature tokens and WCAG AA contrast in light and dark. Static.

Run: cd tests && python3 -m unittest skins.skin_game_test
"""
import re
import unittest

from skincss import skins, strip
from skins.skin_terra_test import lum, over, rgb

GAME = ("arcade", "league", "pixel")


def tokens(name):
    css = strip("".join(f.read_text(encoding="utf-8") for f in skins()[name]))
    return css, dict(re.findall(r"(--k-[\w-]+):\s*((?:[^;()]|\((?:[^()]|\([^()]*\))*\))+);", css.split("}")[0]))


def deref(tok, v):
    while m := re.fullmatch(r"\s*var\((--[\w-]+)\)\s*", v):
        v = tok[m.group(1)]
    return v.strip()


def ratio(tok, fg, bg, mode):
    look = lambda n: tok[n]
    base = rgb(tok["--k-surface"], mode, look)[:3]
    b = over(rgb(tok[bg], mode, look), base)
    f = over(rgb(tok[fg], mode, look), b)
    hi, lo = sorted((lum(f), lum(b)), reverse=True)
    return (hi + .05) / (lo + .05)


class SkinGame(unittest.TestCase):
    def test_contrast_aa(self):
        pairs = {"body text": ("--k-text", "--k-bg"), "muted text": ("--k-muted", "--k-surface"), "primary label": ("--k-on-accent", "--k-accent"),
                 "selected tab": ("--k-nav-sel-c", "--k-nav-sel-bg"), "head band": ("--k-thead-c", "--k-thead-bg"), "heading": ("--k-ink", "--k-surface")}
        for name in GAME:
            tok = tokens(name)[1]
            for mode in (0, 1):
                for what, (fg, bg) in pairs.items():
                    with self.subTest(skin=name, mode=mode, pair=what):
                        self.assertGreaterEqual(ratio(tok, fg, bg, mode), 4.5)

    def test_solid_lip_not_a_blur(self):
        """Cards and buttons stand on a hard lip (no blur), the game look; pixel's lip also steps right."""
        for name in GAME:
            css, tok = tokens(name)
            self.assertRegex(deref(tok, tok["--k-shadow-sm"]), r"^\S+ \S+ 0 ", name)  # x y 0-blur colour
            self.assertIn("translate", css, f"{name}: buttons press down into their lip")
        self.assertRegex(tokens("pixel")[1]["--k-pixel-block"], r"^\.\d+rem \.\d+rem 0 ")

    def test_shapes(self):
        self.assertEqual(tokens("pixel")[1]["--k-r"].strip(), ".125rem")  # square blocks
        for name in ("arcade", "league"):
            self.assertRegex(tokens(name)[0], r"\.k-tab \{ border-radius: 99rem", f"{name}: pill tabs")


if __name__ == "__main__":
    unittest.main()
