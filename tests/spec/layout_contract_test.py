"""Every class and data-attribute named in control-spec.md's 'Layout contracts' tables exists in web/css."""
import re
import unittest
from pathlib import Path

ROOT = next(p for p in Path(__file__).resolve().parents if (p / "control-spec.md").exists())
CSS = "\n".join(f.read_text(encoding="utf-8") for f in (ROOT / "web" / "css").rglob("*.css"))


def contract():
    text = (ROOT / "control-spec.md").read_text(encoding="utf-8")
    body = text.split("## Layout contracts", 1)[1].split("\n#", 1)[0]
    return re.findall(r"`((?:k|data)-[a-z0-9-]+)`", body)


class LayoutContract(unittest.TestCase):
    def test_section_has_the_layouts(self):
        names = set(contract())
        for n in ("k-stack", "k-row", "k-grid", "k-split", "k-shell", "data-pane", "data-nav", "k-reel", "k-frame"):
            self.assertIn(n, names)

    def test_every_documented_name_is_in_css(self):
        missing = []
        for n in sorted(set(contract())):
            pat = r"\.%s(?![\w-])" % re.escape(n) if n.startswith("k-") else re.escape(n)
            if not re.search(pat, CSS):
                missing.append(n)
        self.assertEqual(missing, [])


if __name__ == "__main__":
    unittest.main()
