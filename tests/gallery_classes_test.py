"""Every k-* class the gallery uses must have a CSS rule in web/css (static check, no browser)."""
import re
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
GALLERY = ROOT / "templates/wails/web"
INTENT = re.compile(r"-(success|warn|danger|info|primary)$")  # styled by [class*="-intent"] selectors


class GalleryClasses(unittest.TestCase):
    def test_classes_have_rules(self):
        css = "\n".join(p.read_text(encoding="utf-8") for p in (ROOT / "web/css").glob("*.css"))
        defined = set(re.findall(r"\.(k-[a-z0-9][a-z0-9-]*)", css))
        used = set()
        for p in [*GALLERY.glob("gallery*.js"), *GALLERY.glob("gallery*.html")]:
            used |= set(re.findall(r"(?<![-\w])(k-[a-z0-9][a-z0-9-]*[a-z0-9])(?![-\w])", p.read_text(encoding="utf-8")))
        missing = sorted(c for c in used if c not in defined and INTENT.sub("", c) not in defined)
        self.assertEqual(missing, [], "gallery uses classes with no CSS rule")


if __name__ == "__main__":
    unittest.main()
