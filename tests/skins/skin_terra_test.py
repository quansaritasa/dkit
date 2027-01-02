"""Terra-only looks and WCAG AA contrast. Generic skin rules (scope, units, imports) are in skins_test.py. Static.

Run: cd tests && python3 -m unittest skin_terra_test
"""
import re
import unittest

from skincss import scope, skins, strip

SCOPE = scope("terra")
FILES = skins()["terra"]
CSS = strip("".join(f.read_text(encoding="utf-8") for f in FILES))
TOKENS = dict(re.findall(r"(--k-[\w-]+):\s*((?:[^;()]|\((?:[^()]|\([^()]*\))*\))+);", CSS.split("}")[0]))


def split_args(s):
    out, d, cur = [], 0, ""
    for c in s:
        d += {"(": 1, ")": -1}.get(c, 0)
        if c == "," and not d:
            out.append(cur.strip())
            cur = ""
        else:
            cur += c
    return out + [cur.strip()]


def rgb(value, mode, tok_of=lambda n: TOKENS[n]):
    """Resolve a token value to (r, g, b, a) for mode 0 (light) or 1 (dark)."""
    v = value.strip()
    if m := re.fullmatch(r"var\((--[\w-]+)\)", v):
        return rgb(tok_of(m.group(1)), mode, tok_of)
    if m := re.fullmatch(r"light-dark\((.*)\)", v, re.S):
        return rgb(split_args(m.group(1))[mode], mode, tok_of)
    if m := re.fullmatch(r"color-mix\(in srgb, (.*)\)", v, re.S):
        (c1, *p1), (c2, *p2) = [a.rsplit(" ", 1) if a.endswith("%") else (a,) for a in split_args(m.group(1))]
        a, b = rgb(c1, mode, tok_of), (0, 0, 0, 0) if c2 == "transparent" else rgb(c2, mode, tok_of)
        w = float(p1[0][:-1]) / 100 if p1 else 1 - (float(p2[0][:-1]) / 100 if p2 else .5)
        al = a[3] * w + b[3] * (1 - w)
        return (*(round((a[i] * a[3] * w + b[i] * b[3] * (1 - w)) / al) if al else 0 for i in range(3)), al)
    if m := re.fullmatch(r"#([0-9a-f]{6})", v, re.I):
        return (*(int(m.group(1)[i:i + 2], 16) for i in (0, 2, 4)), 1)
    raise ValueError(v)


def over(fg, bg):
    return tuple(round(fg[i] * fg[3] + bg[i] * (1 - fg[3])) for i in range(3))


def lum(c):
    f = lambda x: (x / 255 / 12.92) if x / 255 <= .03928 else ((x / 255 + .055) / 1.055) ** 2.4
    return .2126 * f(c[0]) + .7152 * f(c[1]) + .0722 * f(c[2])


def ratio(fg, bg, mode):
    base = rgb(TOKENS["--k-surface"], mode)[:3]
    b = over(rgb(bg, mode), base)
    f = over(rgb(fg, mode), b)
    hi, lo = sorted((lum(f), lum(b)), reverse=True)
    return (hi + .05) / (lo + .05)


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
