"""Guard for the geo skin files: scoped selectors, tokens, reduced motion, size. Static, no browser.

Run: cd tests && python3 -m unittest skin_geo_test
"""
import re
import unittest

from kitpage import WEB
from skin_tokens_test import DEFAULTS

CSS = WEB / "css"
SCOPE = '[data-skin="geo"]'
MUST_SET = ("--k-corner", "--k-cut", "--k-clip", "--k-surface-style", "--k-ctl-bg", "--k-bw", "--k-border",
            "--k-glow", "--k-focus-color", "--k-ease-ctl")
FILES = sorted(CSS.glob("skin-geo*.css"))


def strip(css):
    return re.sub(r"/\*.*?\*/", "", css, flags=re.S)


def split_top(sel):
    """Split a selector list on commas outside (), []."""
    out, d, cur = [], 0, ""
    for c in sel:
        d += {"(": 1, "[": 1, ")": -1, "]": -1}.get(c, 0)
        if c == "," and not d:
            out.append(cur.strip())
            cur = ""
        else:
            cur += c
    return out + [cur.strip()]


def blocks(css, depth=0, kf=False):
    """Yield (prelude, body, depth, in_keyframes) for every block, descending into at-rules."""
    i, n = 0, len(css)
    while i < n:
        j = css.find("{", i)
        if j < 0:
            return
        prelude, d, k = css[i:j].strip(), 1, j + 1
        while d and k < n:
            d += {"{": 1, "}": -1}.get(css[k], 0)
            k += 1
        body = css[j + 1:k - 1]
        yield prelude, body, depth, kf
        if prelude.startswith("@"):
            yield from blocks(body, depth + 1, kf or prelude.startswith("@keyframes"))
        i = k


class SkinGeo(unittest.TestCase):
    def test_files_exist(self):
        self.assertTrue(FILES)

    def test_scoped_selectors_and_at_rules(self):
        for f in FILES:
            for pre, _, _, kf in blocks(strip(f.read_text())):
                if kf:
                    continue
                if pre.startswith("@"):
                    ok = pre in ("@media (prefers-reduced-motion: reduce)", "@supports selector(::-webkit-scrollbar)") or re.fullmatch(r"@keyframes k-geo-[\w-]+", pre)
                    self.assertTrue(ok, f"{f.name}: {pre}")
                    continue
                for sel in split_top(pre):
                    scoped = sel.startswith(SCOPE) or sel == f":where({SCOPE}, {SCOPE} *)"
                    self.assertTrue(scoped, f"{f.name}: {sel}")

    def test_bare_block_is_tokens_only(self):
        for f in FILES:
            for pre, body, _, _ in blocks(strip(f.read_text())):
                if pre == SCOPE:
                    for decl in filter(str.strip, body.split(";")):
                        self.assertTrue(decl.strip().startswith("--"), f"{f.name}: {decl.strip()}")

    def test_classes_exist_in_kit(self):
        others = "".join(f.read_text() for f in CSS.glob("*.css") if f not in FILES)
        for f in FILES:
            for cls in set(re.findall(r"\.(k-[a-z][\w-]*)", strip(f.read_text()))):
                if not cls.startswith("k-geo-"):
                    self.assertRegex(others, r"\." + re.escape(cls) + r"(?![\w-])", f"{f.name}: .{cls}")

    def test_bubble_covered(self):
        css = strip("".join(f.read_text() for f in FILES))
        for cls in (".k-bubble", ".k-bubble-me", ".k-bubble-typing"):
            self.assertRegex(css, re.escape(SCOPE) + " " + re.escape(cls) + r"[\s,{>:]", cls)
        self.assertRegex(css, re.escape(SCOPE) + r" \.k-bubble \{[^}]*clip-path: var\(--k-clip\)")

    def test_tasks_covered(self):
        css = strip("".join(f.read_text() for f in FILES))
        rule = re.search(re.escape(SCOPE) + r" \.k-tasks \{([^}]*)\}", css)
        self.assertTrue(rule, ".k-tasks has no geo rule")
        for decl in ("clip-path: var(--k-clip)", "border-color: var(--k-line)", "box-shadow: inset"):
            self.assertIn(decl, rule.group(1))

    def test_tree_and_scrollbar_covered(self):
        css = strip("".join(f.read_text() for f in FILES))
        rule = re.search(re.escape(SCOPE) + r' \.k-tree-item\[aria-selected="true"\] \{([^}]*)\}', css)
        self.assertTrue(rule, "selected .k-tree-item has no geo rule")
        self.assertIn("var(--k-geo-c)", rule.group(1))
        self.assertRegex(css, re.escape(SCOPE) + r" \.k-tree-item \{[^}]*clip-path: var\(--k-clip\)")
        for tok in ("--k-scroll-thumb", "--k-scroll-thumb-hover"):
            self.assertRegex(css, re.escape(SCOPE) + r" \{[^}]*" + re.escape(tok) + r": color-mix\([^;]*--k-geo-c", tok)
        self.assertNotRegex(css, r":is\([^)]*::", "pseudo-elements are invalid inside :is()")

    def test_popups_take_window_frame(self):
        """Dialog, window and popover get the outline surface (fill, cyan line, square) and float with glow + pop shadow."""
        css = strip("".join(f.read_text() for f in FILES))
        rules = re.findall(re.escape(SCOPE) + r" :is\(([^)]*)\) \{([^}]*)\}", css)
        for cls in (".k-dialog", ".k-win", ".k-popover"):
            for decl in ("background: color-mix(in srgb, var(--k-surface) 90%", "border-color: var(--k-border)", "border-radius: 0"):
                self.assertTrue(any(re.search(re.escape(cls) + r"(?![\w-])", sel) and decl in body for sel, body in rules), f"{cls}: {decl}")
            self.assertTrue(any(re.search(re.escape(cls) + r"(?![\w-])", sel) and "box-shadow: var(--k-glow), var(--k-shadow-pop)" in body
                                for sel, body in rules), f"{cls}: glow + pop shadow")

    def test_accent_follows_color_scheme(self):
        self.assertIn("--k-geo-c: light-dark(", FILES[-1].read_text() + FILES[0].read_text())

    def test_sets_skin_tokens(self):
        css = strip("".join(f.read_text() for f in FILES))
        for tok in MUST_SET:
            self.assertIn(tok, DEFAULTS)
            self.assertRegex(css, re.escape(SCOPE) + r" \{[^}]*" + re.escape(tok) + r":", tok)

    def test_hairlines_follow_skin(self):
        css = strip("".join(f.read_text() for f in FILES))
        for tok in ("--k-line", "--k-line-strong"):
            self.assertRegex(css, re.escape(SCOPE) + r" \{[^}]*" + re.escape(tok) + r": color-mix\([^;]*--k-geo-c", tok)

    def test_imported_last(self):
        imports = re.findall(r'@import url\("css/([^"]+)"\)', (WEB / "kit.css").read_text())
        self.assertEqual(set(imports[-len(FILES):]), {f.name for f in FILES})
        self.assertEqual(imports[imports.index("hud.css") + 1:], imports[-len(FILES):])

    def test_reduced_motion_covers_keyframes(self):
        css = strip("".join(f.read_text() for f in FILES))
        used = set(re.findall(r"animation:\s*(k-geo-[\w-]+)", css))
        self.assertTrue(used)
        self.assertEqual(used, set(re.findall(r"@keyframes (k-geo-[\w-]+)", css)))
        rm = [b for p, b, _, _ in blocks(css) if p == "@media (prefers-reduced-motion: reduce)"]
        self.assertTrue(rm)
        self.assertIn("animation: none !important", rm[0])
        self.assertIn("transition-property", rm[0])

    def test_size_and_units(self):
        for f in FILES:
            text = f.read_text()
            self.assertLessEqual(len(text.splitlines()), 200, f.name)
            code = strip(text)
            for m in re.finditer(r"(?<![\w.#-])(\d+(?:\.\d+)?)px\b", code):
                self.assertIn(m.group(1), ("1", "2"), f"{f.name}: {m.group(0)}")
            self.assertNotRegex(code, r"max-width:\s*\d")


if __name__ == "__main__":
    unittest.main()
