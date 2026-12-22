"""Static check of web/js layering: base <- services <- controls <- widgets, files <= 200 lines."""
import re
import unittest
from pathlib import Path

JS = Path(__file__).resolve().parent.parent / "web" / "js"
ORDER = ["base", "services", "controls", "widgets"]
IMPORT = re.compile(r'^import\s[^;]*?from\s+"(\.[^"]+)"', re.M)


def layer(p):
    return ORDER.index(p.relative_to(JS).parts[0])


class Layers(unittest.TestCase):
    def test_imports_point_down(self):
        bad = []
        for f in JS.rglob("*.js"):
            for rel in IMPORT.findall(f.read_text(encoding="utf-8")):
                dst = (f.parent / rel).resolve()
                if JS in dst.parents and layer(dst) > layer(f):
                    bad.append(f"{f.relative_to(JS)} -> {rel}")
        self.assertEqual(bad, [])

    def test_files_within_200_lines(self):
        big = [str(f.relative_to(JS)) for f in JS.rglob("*.js") if len(f.read_text(encoding="utf-8").splitlines()) > 200]
        self.assertEqual(big, [])


if __name__ == "__main__":
    unittest.main()
