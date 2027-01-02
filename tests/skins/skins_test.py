"""Guard for every skin (`web/css/skins/<name>/*.css`): scoped selectors, tokens, import order, reduced motion, size.
A new skin is covered with no test edits. Skin-specific looks live in `skin_<name>_test.py`. Static, no browser.

Run: python3 -m unittest discover -s tests -p "skins_test.py"
"""
import re
import unittest

from kitpage import WEB
from skincss import CSS, blocks, scope, skins, split_top, strip
from skins.skin_tokens_test import DEFAULTS

MUST_SET = ("--k-corner", "--k-cut", "--k-clip", "--k-surface-style", "--k-ctl-bg", "--k-bw", "--k-border",
            "--k-glow", "--k-focus-color", "--k-ease-ctl")
RM = "@media (prefers-reduced-motion: reduce)"
SKINS = skins()
ALL = [f for fs in SKINS.values() for f in fs]


class Skins(unittest.TestCase):
    def each(self):
        """(name, files, stripped css) per skin; callers open their own subTest."""
        return [(n, fs, strip("".join(f.read_text(encoding="utf-8") for f in fs))) for n, fs in SKINS.items()]

    def test_skins_exist(self):
        self.assertIn("geo", SKINS)

    def test_scoped_selectors_and_at_rules(self):
        for name, files, _ in self.each():
            with self.subTest(skin=name):
                s = scope(name)
                for f in files:
                    for pre, _, _, kf in blocks(strip(f.read_text(encoding="utf-8"))):
                        if kf:
                            continue
                        if pre.startswith("@"):
                            ok = pre in (RM, "@supports selector(::-webkit-scrollbar)") or re.fullmatch(rf"@keyframes k-{name}-[\w-]+", pre)
                            self.assertTrue(ok, f"{f.name}: {pre}")
                            continue
                        for sel in split_top(pre):
                            self.assertTrue(sel.startswith(s) or sel == f":where({s}, {s} *)", f"{f.name}: {sel}")

    def test_bare_block_is_tokens_only(self):
        for name, files, _ in self.each():
            with self.subTest(skin=name):
                for f in files:
                    for pre, body, _, _ in blocks(strip(f.read_text(encoding="utf-8"))):
                        if pre == scope(name):
                            for decl in filter(str.strip, body.split(";")):
                                self.assertTrue(decl.strip().startswith("--"), f"{f.name}: {decl.strip()}")

    def test_classes_exist_in_kit(self):
        kit = [f for f in CSS.rglob("*.css") if f not in ALL] + sorted((WEB / "reply").glob("*.css"))  # reply add-on parts are skinnable too
        others = "".join(f.read_text(encoding="utf-8") for f in kit)
        for name, files, _ in self.each():
            with self.subTest(skin=name):
                for f in files:
                    for cls in set(re.findall(r"\.(k-[a-z][\w-]*)", strip(f.read_text(encoding="utf-8")))):
                        if not cls.startswith(f"k-{name}-"):
                            self.assertRegex(others, r"\." + re.escape(cls) + r"(?![\w-])", f"{f.name}: .{cls}")

    def test_sets_skin_tokens(self):
        for name, _, css in self.each():
            with self.subTest(skin=name):
                for tok in MUST_SET:
                    self.assertIn(tok, DEFAULTS)
                    self.assertRegex(css, re.escape(scope(name)) + r" \{[^}]*" + re.escape(tok) + r":", tok)

    def test_accent_follows_color_scheme(self):
        for name, _, css in self.each():
            with self.subTest(skin=name):
                self.assertIn(f"--k-{name}-c: light-dark(", css)

    def test_imported_last_in_skin_layer(self):
        """kit.css imports skins/index.css after hud.css in layer dkit.skin, then sel.css and custom.css; index.css lists every
        skin file with no layer of its own (it would nest), each skin's files together."""
        imports = re.findall(r'@import url\("css/([^"]+)"\)\s*(layer\([\w.]+\))?', (WEB / "kit.css").read_text(encoding="utf-8"))
        names = [n for n, _ in imports]
        tail = imports[names.index("widgets/hud.css") + 1:]
        self.assertEqual(tail, [("skins/index.css", "layer(dkit.skin)"), ("sel.css", "layer(dkit.sel)"), ("custom.css", "layer(dkit.custom)")],
                         "skins, then selected styles, then user overrides last")
        index = re.findall(r'@import url\("([^"]+)"\)([^;]*);', strip((CSS / "skins" / "index.css").read_text(encoding="utf-8")))
        self.assertEqual([l.strip() for _, l in index if l.strip()], [], "no layer() inside skins/index.css")
        files = [f for f, _ in index]
        self.assertEqual(sorted(files), sorted(f.relative_to(CSS / "skins").as_posix() for f in ALL))
        order = [f.split("/")[0] for f in files]
        runs = [k for i, k in enumerate(order) if i == 0 or order[i - 1] != k]
        self.assertEqual(len(runs), len(set(runs)), "a skin's files must be imported together")

    def test_reduced_motion_covers_keyframes(self):
        for name, _, css in self.each():
            with self.subTest(skin=name):
                used = set(re.findall(rf"animation:\s*(k-{name}-[\w-]+)", css))
                self.assertEqual(used, set(re.findall(rf"@keyframes (k-{name}-[\w-]+)", css)))
                if not used:
                    continue
                rm = [b for p, b, _, _ in blocks(css) if p == RM]
                self.assertTrue(rm, "keyframes need a reduced-motion block")
                self.assertIn("animation: none !important", rm[0])
                self.assertIn("transition-property", rm[0])

    def test_size_and_units(self):
        for name, files, _ in self.each():
            with self.subTest(skin=name):
                for f in files:
                    text = f.read_text(encoding="utf-8")
                    self.assertLessEqual(len(text.splitlines()), 200, f.name)
                    code = strip(text)
                    for m in re.finditer(r"(?<![\w.#-])(\d+(?:\.\d+)?)px\b", code):
                        self.assertIn(m.group(1), ("1", "2"), f"{f.name}: {m.group(0)}")
                    self.assertNotRegex(code, r"max-width:\s*\d")


if __name__ == "__main__":
    unittest.main()
