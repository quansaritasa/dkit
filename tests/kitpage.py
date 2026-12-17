"""Shared by the kit page tests: serves web/ as /kit/ with a bare page, so no Go toolchain is needed."""
import functools
import http.server
import tempfile
import threading
import unittest
from pathlib import Path

from playwright.sync_api import sync_playwright

WEB = Path(__file__).resolve().parent.parent / "web"
PAGE = '<!doctype html><html data-os="linux"><link rel="stylesheet" href="/kit/kit.css"><body></body>'  # pin the OS: mac sets html font-size 87.5%, tests assume 16px/rem


class KitPage(unittest.TestCase):
    """One static server and browser per class; each test gets a fresh page at self.page."""

    @classmethod
    def setUpClass(cls):
        cls.tmp = tempfile.TemporaryDirectory()
        (Path(cls.tmp.name) / "kit").symlink_to(WEB)
        (Path(cls.tmp.name) / "index.html").write_text(PAGE)
        class Quiet(http.server.SimpleHTTPRequestHandler):
            def log_message(self, *args):
                pass

        handler = functools.partial(Quiet, directory=cls.tmp.name)
        class Server(http.server.ThreadingHTTPServer):
            request_queue_size = 128  # default 5 overflows when the browser fetches kit.js's module graph; Windows then resets connections

        cls.srv = Server(("127.0.0.1", 0), handler)
        threading.Thread(target=cls.srv.serve_forever, daemon=True).start()
        cls.url = "http://127.0.0.1:%d/" % cls.srv.server_port
        cls.pw = sync_playwright().start()
        cls.browser = cls.pw.chromium.launch()

    @classmethod
    def tearDownClass(cls):
        cls.browser.close()
        cls.pw.stop()
        cls.srv.shutdown()
        cls.srv.server_close()
        cls.tmp.cleanup()

    def tearDown(self):
        self.page.close()
        self.assertEqual(self.errors, [])

    def setUp(self):
        self.page = self.browser.new_page(viewport={"width": 900, "height": 700})
        self.errors = []
        self.page.on("pageerror", lambda e: self.errors.append(str(e)))
        self.page.goto(self.url)
