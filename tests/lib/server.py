"""Server: a TestCase base that starts the template dev server and one Chromium for the whole class."""

import os
import re
import subprocess
import tempfile
import unittest
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[2]
TEMPLATE = ROOT / "templates" / "wails"


class Server(unittest.TestCase):
    """Starts the template dev server and one browser for the whole class."""

    @classmethod
    def setUpClass(cls):
        # Build, then run the binary: killing `go run` on Windows leaves its child server running.
        cls.bin = tempfile.TemporaryDirectory()
        exe = str(Path(cls.bin.name) / ("web.exe" if os.name == "nt" else "web"))
        subprocess.run(["go", "build", "-o", exe, "./cmd/web"], cwd=TEMPLATE, check=True)
        cls.srv = subprocess.Popen([exe, "-addr", "127.0.0.1:0"], cwd=TEMPLATE,
                                   stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True, env={**os.environ})
        line = cls.srv.stdout.readline()
        m = re.search(r"(http://\S+)", line)
        if not m:
            cls.srv.kill()
            raise RuntimeError("dev server did not start: " + line)
        cls.url = m.group(1)
        cls.pw = sync_playwright().start()
        cls.browser = cls.pw.chromium.launch()

    @classmethod
    def tearDownClass(cls):
        cls.browser.close()
        cls.pw.stop()
        cls.srv.kill()
        cls.srv.wait()
        cls.srv.stdout.close()
        cls.bin.cleanup()

    def tearDown(self):
        self.page.close()
        self.assertEqual(self.errors, [])

    def kit(self, expr):
        """Run expr with `kit` bound to the page's kit.js module."""
        return self.page.evaluate(f"async () => {{ const kit = await import('/kit/kit.js'); return {expr}; }}")
