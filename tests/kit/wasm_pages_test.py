"""The Pages site: app.html runs the starter routes as wasm, with no Go server.

Run: python3 -m unittest discover -s tests/kit -p "wasm_pages_test.py"
"""
import functools
import http.server
import shutil
import subprocess
import tempfile
import threading
import unittest
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[2]


@unittest.skipUnless(shutil.which("go"), "go is not installed")
class WasmPages(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.tmp = tempfile.TemporaryDirectory()
        site = Path(cls.tmp.name) / "site"
        subprocess.run(["sh", str(ROOT / "scripts/pages.sh"), "build", str(site)], check=True, capture_output=True)

        class Quiet(http.server.SimpleHTTPRequestHandler):
            def log_message(self, *args):
                pass

        cls.srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=str(site)))
        threading.Thread(target=cls.srv.serve_forever, daemon=True).start()
        cls.url = "http://127.0.0.1:%d/app.html" % cls.srv.server_port
        cls.pw = sync_playwright().start()
        cls.browser = cls.pw.chromium.launch()

    @classmethod
    def tearDownClass(cls):
        cls.browser.close()
        cls.pw.stop()
        cls.srv.shutdown()
        cls.srv.server_close()
        cls.tmp.cleanup()

    def test_routes_and_events_run_in_the_page(self):
        page = self.browser.new_page()
        errors = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.goto(self.url)
        page.wait_for_selector(".k-item", timeout=60000)
        self.assertEqual(page.evaluate("import('/kit/kit.js').then((k) => k.transportName())"), "wasm")
        self.assertEqual(page.locator(".k-item").count(), 2)
        page.evaluate("""import('/kit/kit.js').then((k) => { window.__ev = []; k.on('items:changed', (n) => window.__ev.push(n)); })""")
        page.fill("#text", "Added in wasm")
        page.keyboard.press("Enter")
        page.locator("dialog button.k-btn-primary").click()  # the page asks "Add ...?" first
        page.wait_for_function("document.querySelectorAll('.k-item').length === 3")
        page.wait_for_function("window.__ev.length > 0")
        self.assertEqual(page.evaluate("window.__ev"), [3])
        page.fill("#text", "   ")
        page.keyboard.press("Enter")
        page.wait_for_selector("text=text is empty")
        self.assertEqual(page.locator(".k-item").count(), 3)
        page.close()
        self.assertEqual(errors, [])


if __name__ == "__main__":
    unittest.main()
