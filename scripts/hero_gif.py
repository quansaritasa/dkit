"""Records the README hero GIF: the gallery switching through every skin.

    python3 scripts/hero_gif.py [out.gif]      # default docs/media/hero.gif

Needs Go, Playwright (Chromium) and ffmpeg. Serves the gallery with templates/wails/cmd/web on a free port.
"""
import socket
import subprocess
import sys
import tempfile
import time
import urllib.request
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
OUT = Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT / "docs/media/hero.gif"
# (skin, theme) per frame; skin "" = classic, as in the gallery's skin select. Themes vary so every frame reads apart.
FRAMES = [("", "light"), ("geo", "dark"), ("soft", "lavender"), ("dense", "charcoal"), ("ink", "sage"), ("wire", "midnight"), ("cathedral", "dark")]
HOLD = 0.9  # seconds per skin


def free_port():
    with socket.socket() as s:
        s.bind(("127.0.0.1", 0))
        return s.getsockname()[1]


def wait(url, proc):
    for _ in range(300):
        if proc.poll() is not None:
            sys.exit("gallery server exited")
        try:
            urllib.request.urlopen(url, timeout=1)
            return
        except OSError:
            time.sleep(0.2)
    sys.exit("gallery server did not start")


def main():
    port = free_port()
    tmp_dir = tempfile.TemporaryDirectory()
    tmp = tmp_dir.name
    # Build, then run: terminating "go run" would leave its child server running.
    subprocess.run(["go", "build", "-o", f"{tmp}/web", "./cmd/web"], cwd=ROOT / "templates/wails", check=True)
    srv = subprocess.Popen([f"{tmp}/web", "-addr", f"127.0.0.1:{port}"], cwd=ROOT / "templates/wails",
                           stdout=subprocess.DEVNULL)
    try:
        url = f"http://127.0.0.1:{port}/gallery.html"
        wait(url, srv)
        with sync_playwright() as pw:
            browser = pw.chromium.launch()
            page = browser.new_page(viewport={"width": 1200, "height": 750}, device_scale_factor=1, reduced_motion="reduce")
            page.goto(url, wait_until="domcontentloaded")  # "load" never fires: the event stream stays open
            page.wait_for_selector("#skin-select")
            page.evaluate("document.fonts.ready")
            page.wait_for_timeout(1000)
            for i, (skin, theme) in enumerate(FRAMES):
                page.select_option("#skin-select", skin)
                page.evaluate("t => document.documentElement.dataset.theme = t", theme)
                page.wait_for_timeout(400)
                page.screenshot(path=f"{tmp}/{i:02d}.png")
            browser.close()
            OUT.parent.mkdir(parents=True, exist_ok=True)
            subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-framerate", str(1 / HOLD), "-i", f"{tmp}/%02d.png",
                            "-vf", "scale=900:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=128[p];[b][p]paletteuse=dither=bayer",
                            "-loop", "0", str(OUT)], check=True)
        print(f"{OUT} ({OUT.stat().st_size // 1024} KB)")
    finally:
        srv.terminate()
        srv.wait()
        tmp_dir.cleanup()


if __name__ == "__main__":
    main()
