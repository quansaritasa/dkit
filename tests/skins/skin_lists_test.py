"""The hand-kept skin lists in the gallery match the skin folders: skin.js `known` and the #skin-select options in every gallery page. Static.

A skin missing from a list silently falls back to classic there.
Run: cd tests && python3 -m unittest skins.skin_lists_test
"""
import re
import unittest

from kitpage import WEB
from skincss import skins

GALLERY = WEB.parent / "templates" / "wails" / "web"


class SkinLists(unittest.TestCase):
    def test_lists_match_skin_folders(self):
        want = sorted(skins())
        known = re.search(r"const known = \[([^\]]*)\]", (GALLERY / "gallery" / "frame" / "skin.js").read_text(encoding="utf-8")).group(1)
        self.assertEqual(sorted(re.findall(r'"(\w+)"', known)), want, "skin.js known")
        for page in ("gallery.html", "gallery-forms.html", "gallery-app.html"):
            with self.subTest(page=page):
                sel = re.search(r'<select id="skin-select"[^>]*>(.*?)</select>', (GALLERY / page).read_text(encoding="utf-8"), re.S).group(1)
                self.assertEqual(sorted(v for v in re.findall(r'<option value="(\w*)"', sel) if v), want)


if __name__ == "__main__":
    unittest.main()
