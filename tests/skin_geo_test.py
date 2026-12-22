"""Geo-only looks: bubble, tasks, tree, popups, hairlines. Generic skin rules (scope, units, imports) are in skins_test.py. Static.

Run: cd tests && python3 -m unittest skin_geo_test
"""
import re
import unittest

from skincss import scope, skins, strip

SCOPE = scope("geo")
FILES = skins()["geo"]


class SkinGeo(unittest.TestCase):
    def test_bubble_covered(self):
        css = strip("".join(f.read_text(encoding="utf-8") for f in FILES))
        for cls in (".k-bubble", ".k-bubble-me", ".k-bubble-typing"):
            self.assertRegex(css, re.escape(SCOPE) + " " + re.escape(cls) + r"[\s,{>:]", cls)
        self.assertRegex(css, re.escape(SCOPE) + r" \.k-bubble \{[^}]*clip-path: var\(--k-clip\)")

    def test_tasks_covered(self):
        css = strip("".join(f.read_text(encoding="utf-8") for f in FILES))
        rule = re.search(re.escape(SCOPE) + r" \.k-tasks \{([^}]*)\}", css)
        self.assertTrue(rule, ".k-tasks has no geo rule")
        for decl in ("clip-path: var(--k-clip)", "border-color: var(--k-line)", "box-shadow: inset"):
            self.assertIn(decl, rule.group(1))

    def test_tree_and_scrollbar_covered(self):
        css = strip("".join(f.read_text(encoding="utf-8") for f in FILES))
        rule = re.search(re.escape(SCOPE) + r' \.k-tree-item\[aria-selected="true"\] \{([^}]*)\}', css)
        self.assertTrue(rule, "selected .k-tree-item has no geo rule")
        self.assertIn("var(--k-geo-c)", rule.group(1))
        self.assertRegex(css, re.escape(SCOPE) + r" \.k-tree-item \{[^}]*clip-path: var\(--k-clip\)")
        for tok in ("--k-scroll-thumb", "--k-scroll-thumb-hover"):
            self.assertRegex(css, re.escape(SCOPE) + r" \{[^}]*" + re.escape(tok) + r": color-mix\([^;]*--k-geo-c", tok)
        self.assertNotRegex(css, r":is\([^)]*::", "pseudo-elements are invalid inside :is()")

    def test_popups_take_window_frame(self):
        """Dialog, window and popover get the outline surface (fill, cyan line, square) and float with glow + pop shadow."""
        css = strip("".join(f.read_text(encoding="utf-8") for f in FILES))
        rules = re.findall(re.escape(SCOPE) + r" :is\(([^)]*)\) \{([^}]*)\}", css)
        for cls in (".k-dialog", ".k-win", ".k-popover"):
            for decl in ("background: color-mix(in srgb, var(--k-surface) 90%", "border-color: var(--k-border)", "border-radius: 0"):
                self.assertTrue(any(re.search(re.escape(cls) + r"(?![\w-])", sel) and decl in body for sel, body in rules), f"{cls}: {decl}")
            self.assertTrue(any(re.search(re.escape(cls) + r"(?![\w-])", sel) and "box-shadow: var(--k-glow), var(--k-shadow-pop)" in body
                                for sel, body in rules), f"{cls}: glow + pop shadow")

    def test_hairlines_follow_skin(self):
        css = strip("".join(f.read_text(encoding="utf-8") for f in FILES))
        for tok in ("--k-line", "--k-line-strong"):
            self.assertRegex(css, re.escape(SCOPE) + r" \{[^}]*" + re.escape(tok) + r": color-mix\([^;]*--k-geo-c", tok)



if __name__ == "__main__":
    unittest.main()
