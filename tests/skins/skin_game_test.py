"""Game skins (arcade, league, pixel): each look's signature tokens and WCAG AA contrast in light and dark. Static.

Run: cd tests && python3 -m unittest skins.skin_game_test
"""
import re
import unittest

from skincss import ratio, skin_tokens

GAME = ("arcade", "league", "pixel")


def deref(tok, v):
    while m := re.fullmatch(r"\s*var\((--[\w-]+)\)\s*", v):
        v = tok[m.group(1)]
    return v.strip()


class SkinGame(unittest.TestCase):
    def test_contrast_aa(self):
        pairs = {"body text": ("--k-text", "--k-bg"), "muted text": ("--k-muted", "--k-surface"), "primary label": ("--k-on-accent", "--k-accent"),
                 "selected tab": ("--k-nav-sel-c", "--k-nav-sel-bg"), "head band": ("--k-thead-c", "--k-thead-bg"), "heading": ("--k-ink", "--k-surface")}
        for name in GAME:
            tok = skin_tokens(name)[1]
            for mode in (0, 1):
                for what, (fg, bg) in pairs.items():
                    with self.subTest(skin=name, mode=mode, pair=what):
                        self.assertGreaterEqual(ratio(tok, fg, bg, mode), 4.5)

    def test_solid_lip_and_press(self):
        """Cards and buttons stand on a hard lip (no blur), the game look, and a pressed button drops onto it."""
        for name in GAME:
            tok = skin_tokens(name)[1]
            with self.subTest(skin=name):
                self.assertRegex(deref(tok, tok["--k-shadow-sm"]), r"^\S+ \S+ 0 ")  # x y 0-blur colour
                self.assertRegex(deref(tok, tok["--k-btn-sh"]), r"^\S+ \S+ 0 ")
                self.assertRegex(tok["--k-btn-press"].strip(), r"^\S+ \.\d+rem$")  # moves down by the lip
        self.assertRegex(skin_tokens("pixel")[1]["--k-pixel-block"], r"^\.\d+rem \.\d+rem 0 ")  # pixel's lip also steps right

    def test_shapes(self):
        self.assertEqual(skin_tokens("pixel")[1]["--k-r"].strip(), ".125rem")  # square blocks
        for name in ("arcade", "league"):
            self.assertRegex(skin_tokens(name)[0], r"\.k-tab \{ border-radius: var\(--k-r-pill\)", f"{name}: pill tabs")


if __name__ == "__main__":
    unittest.main()
