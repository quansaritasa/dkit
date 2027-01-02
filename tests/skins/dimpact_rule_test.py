"""The .dimpact.json skins rule lists every test that loops over skins, so a skin-only change runs all of them and nothing else.

A test outside tests/skins/ that reads SKINS, skins() or data-skin is skin-aware; if the rule misses it, dimpact would
skip it on a skin change. Static.
Run: cd tests && python3 -m unittest skins.dimpact_rule_test
"""
import glob
import json
import re
import unittest

from kitpage import WEB

ROOT = WEB.parent
SKIN_AWARE = re.compile(r'SKINS|skins\(\)|data-skin|"terra"')


class DimpactSkinsRule(unittest.TestCase):
    def test_rule_covers_every_skin_aware_test(self):
        rules = json.loads((ROOT / ".dimpact.json").read_text(encoding="utf-8"))["rules"]
        rule = next(r for r in rules if re.search(r["match"], "web/css/skins/geo/ctl.css"))
        listed = {f for t in rule["tests"] for f in glob.glob(str(ROOT / t))}
        aware = {str(f) for f in (ROOT / "tests").rglob("*_test.py") if SKIN_AWARE.search(f.read_text(encoding="utf-8"))}
        self.assertEqual(sorted(aware - listed), [], "add these to the web/css/skins/ rule in .dimpact.json")


if __name__ == "__main__":
    unittest.main()
