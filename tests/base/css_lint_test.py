"""web/**/*.css passes stylelint (.stylelintrc.json): unclosed blocks, unknown at-rules and properties.

The same check runs in CI; this copy makes dimpact run it on every CSS change. Skips when npx is missing.

Run: cd tests && python3 -m unittest base.css_lint_test   (needs node; first run downloads stylelint)
"""
import shutil
import subprocess
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
STYLELINT = "stylelint@18.2.0"  # pinned; keep in step with .github/workflows/ci.yml


@unittest.skipIf(shutil.which("npx") is None, "npx not installed")
class CssLint(unittest.TestCase):
    def test_web_css_lints_clean(self):
        r = subprocess.run(["npx", "--yes", STYLELINT, "web/**/*.css"], cwd=ROOT, capture_output=True, text=True, timeout=300)
        self.assertEqual(r.returncode, 0, r.stdout + r.stderr)


if __name__ == "__main__":
    unittest.main()
