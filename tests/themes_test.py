"""themes: every name in --k-themes has a token block, and every preset sets the surface and ink tokens.

Run: cd tests && python3 -m unittest themes_test   (reads tokens.css only; no browser needed)
"""
import re
import unittest
from pathlib import Path

CSS = (Path(__file__).resolve().parent.parent / "web" / "css" / "tokens.css").read_text(encoding="utf-8")
THEMES = re.search(r'--k-themes:\s*"([^"]+)"', CSS).group(1).split()
DARK = {"dark", "midnight", "charcoal"}
NEED = ["bg", "surface", "raised", "soft", "sunken", "ink", "text", "muted", "faint", "line", "line-strong", "accent-soft"]


def block(name):
    m = re.search(r'(?:^|\n)\[data-theme="%s"\]\s*\{(.*?)\n\}' % name, CSS, re.S)
    return m.group(1) if m else None


class Themes(unittest.TestCase):
    def test_list_has_no_duplicates(self):
        self.assertEqual(len(THEMES), len(set(THEMES)))

    def test_presets_set_the_surface_and_ink_tokens(self):
        for name in THEMES:
            if name in ("light", "dark"):
                continue
            body = block(name)
            self.assertIsNotNone(body, name + " is listed but has no [data-theme] block")
            for tok in NEED:
                self.assertIn("--k-%s:" % tok, body, "%s misses --k-%s" % (name, tok))

    def test_dark_presets_start_from_the_dark_base(self):
        base = re.search(r':is\(([^)]*)\)\s*\{\s*color-scheme: dark', CSS).group(1)
        for name in DARK:
            self.assertIn('[data-theme="%s"]' % name, base)

    def test_every_preset_is_listed(self):
        for name in re.findall(r'\n\[data-theme="(\w+)"\]\s*\{', CSS):
            self.assertIn(name, THEMES)


if __name__ == "__main__":
    unittest.main()
