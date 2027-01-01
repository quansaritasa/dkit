"""Serve a page on disk from its own folder with dkit's web/ at /kit, and open it in Chromium. Used by dkit.py and contracts.py."""
import contextlib
import functools
import http.server
import re
import threading
import urllib.parse
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]


class Quiet(http.server.SimpleHTTPRequestHandler):
    protocol_version = "HTTP/1.1"  # keep connections: a page with 200 scripts, opened a few dozen times, runs Windows out of ports

    def log_message(self, *args):
        pass

    def translate_path(self, path):
        """/kit/ is dkit's web/ folder, unless the app has a kit/ of its own."""
        clean = urllib.parse.unquote(urllib.parse.urlsplit(path).path)
        if clean.startswith("/kit/") and not (Path(self.directory) / "kit" / "kit.css").exists():
            file = (ROOT / "web" / clean[5:]).resolve()
            return str(file if file.is_relative_to(ROOT / "web") else ROOT / "web" / "none")
        return super().translate_path(path)


class Server(http.server.ThreadingHTTPServer):
    request_queue_size = 128  # kit.js loads many files at once


def server(page, port=0):
    """Serves a page on disk. Returns (server, address). A page inside this repo is served from the repo, so ../../web resolves."""
    page = Path(page).resolve()
    page = page / "index.html" if page.is_dir() else page
    root = ROOT if page.is_relative_to(ROOT) else page.parent
    srv = Server(("127.0.0.1", port), functools.partial(Quiet, directory=str(root)))
    return srv, f"http://127.0.0.1:{srv.server_port}/{urllib.parse.quote(page.relative_to(root).as_posix())}"


@contextlib.contextmanager
def opened(target, width=1600, height=1000):
    """A page on disk or a running one in a browser, drawn. Yields (page, errors)."""
    from playwright.sync_api import TimeoutError as Late, sync_playwright
    url, srv = str(target), None
    if not re.match(r"https?://", url):
        srv, url = server(target)
        threading.Thread(target=srv.serve_forever, daemon=True).start()
    try:
        with sync_playwright() as pw:
            browser = pw.chromium.launch()
            page, errors = browser.new_page(viewport={"width": width, "height": height}, color_scheme="light"), []
            page.on("pageerror", lambda e: errors.append(str(e)))
            if urllib.parse.urlsplit(url).hostname not in ("127.0.0.1", "localhost"):  # someone's live app: read only
                page.route("**/*", lambda r: r.continue_() if r.request.method == "GET" else r.abort())
            page.goto(url)
            try:
                page.wait_for_load_state("networkidle", timeout=5000)  # a page with a live event stream never gets there
            except Late:
                pass
            if (Path(str(target)) / "ui-map.json").is_file():
                page.wait_for_selector("body[data-ready]", state="attached", timeout=15000)
            yield page, errors
            browser.close()
    finally:
        if srv:
            srv.shutdown()
            srv.server_close()
