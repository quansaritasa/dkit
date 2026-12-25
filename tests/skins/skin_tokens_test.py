"""Shape and behaviour tokens: defaults reproduce the classic look; controls read them.

Run: cd tests && python3 -m unittest skin_tokens_test   (static, no browser)
"""
import re
import unittest

from kitpage import WEB

CSS = WEB / "css"
DEFAULTS = {
    "--k-corner": "round", "--k-cut": ".4375rem", "--k-clip": "none",
    "--k-surface-style": "fill", "--k-ctl-bg": "var(--k-surface)",
    "--k-bw": "1px", "--k-bw-strong": "1.5px",
    "--k-border": "var(--k-line)", "--k-border-strong": "var(--k-line-strong)",
    "--k-glow": "0 0 0 0 transparent",
    "--k-focus-w": "3px", "--k-focus-color": "var(--k-accent-ring)",
    "--k-ease-ctl": "ease",
    "--k-fx-speed": "var(--k-fast)", "--k-ease": "cubic-bezier(.2, .8, .2, 1)",
    "--k-fx-focus": "0 0 0 var(--k-focus-w) var(--k-accent-ring)",
}


class SkinTokens(unittest.TestCase):
    def test_default_values_unchanged(self):
        css = (CSS / "tokens.css").read_text(encoding="utf-8")
        for name, want in DEFAULTS.items():
            m = re.search(re.escape(name) + r":\s*([^;]+);", css)
            self.assertIsNotNone(m, name)
            self.assertEqual(m.group(1).strip(), want, name)

    def test_controls_read_tokens(self):
        css = (CSS / "controls.css").read_text(encoding="utf-8")
        for tok in ("--k-bw", "--k-border", "--k-clip", "--k-ctl-bg", "--k-focus-w", "--k-ease-ctl"):
            self.assertIn(f"var({tok}", css, tok)
        self.assertNotIn("1px solid var(--k-line)", css)

    def test_file_sizes(self):
        for f in CSS.rglob("*.css"):
            self.assertLessEqual(len(f.read_text(encoding="utf-8").splitlines()), 200, f.name)


if __name__ == "__main__":
    unittest.main()
