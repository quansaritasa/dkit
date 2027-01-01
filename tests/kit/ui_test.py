"""Browser tests for kit.js + kit.css, run against the template app's dev server.

    pip install playwright && playwright install chromium
    python3 -m unittest discover -s tests -p "*_test.py"

Covers the http transport only; the Wails transport needs a real desktop build.
"""
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "lib"))  # also runs with discover -s tests/kit alone

from server import Server


class KitUI(Server):
    def setUp(self):
        self.page = self.browser.new_page()
        # pin the OS before kit.js runs: mac sets html font-size 87.5%, tests assume 16px/rem
        self.page.add_init_script("""const o = new MutationObserver(() => { if (document.documentElement) {
            document.documentElement.dataset.os = 'linux'; o.disconnect(); } }); o.observe(document, {childList: true});""")
        self.errors = []
        self.page.on("pageerror", lambda e: self.errors.append(str(e)))
        self.page.goto(self.url)
        self.page.wait_for_selector(".k-item")

    def test_transport_file(self):
        body = self.page.evaluate("fetch('/kit/transport.js').then(r => r.text())")
        self.assertEqual(body, 'export const mode = "http";\nexport const bridge = "";\n')

    def test_call_and_user_error(self):
        self.assertEqual(len(self.kit("await kit.call('items')")), 2)
        msg = self.kit("await kit.call('items/add', {text: ' '}).then(() => 'ok', e => e.message)")
        self.assertEqual(msg, "text is empty")
        msg = self.kit("await kit.call('nope').then(() => 'ok', e => e.message)")
        self.assertIn("unknown method", msg)

    def test_confirm_cancel_and_ok(self):
        self.page.fill("#text", "one")
        self.page.click("#add button")
        self.page.click("dialog[open] .k-btn:not(.k-btn-primary)")
        self.page.wait_for_selector("dialog", state="detached")  # exit transition runs before close()
        self.assertEqual(self.page.locator(".k-item").count(), 2)
        self.page.fill("#text", "two")
        self.page.click("#add button")
        self.page.click("dialog[open] .k-btn-primary")
        self.page.wait_for_selector(".k-toast-success")
        self.assertEqual(self.page.locator(".k-item").count(), 3)

    def test_theme_list_toggle_and_persist(self):
        self.assertEqual(self.kit("kit.theme.list"),
                         ["light", "sage", "mint", "mist", "lavender", "blush", "dark", "midnight", "charcoal"])
        self.kit("kit.theme.set('blush')")
        self.page.click("button[aria-label='Switch theme']")  # cycles to the next listed theme: blush -> dark
        self.assertEqual(self.page.evaluate("document.documentElement.dataset.theme"), "dark")
        self.assertTrue(self.page.evaluate("document.documentElement.classList.contains('dark')"))
        self.page.reload()
        self.page.wait_for_selector(".k-item")
        self.assertEqual(self.page.evaluate("document.documentElement.dataset.theme"), "dark")
        bg = self.page.evaluate("getComputedStyle(document.body).getPropertyValue('--k-surface').trim()")
        self.assertEqual(bg, "#121620")
        self.kit("kit.theme.set('nope')")
        self.assertEqual(self.page.evaluate("document.documentElement.dataset.theme"), "dark")

    def test_on_fans_out_and_cancel_stops_delivery(self):
        got = self.kit("""await new Promise((resolve) => {
            const seen = [];
            const stop = kit.on('items:changed', () => seen.push('a'));
            kit.on('items:changed', (n) => { seen.push('b' + n); setTimeout(() => resolve(seen), 200); });
            stop();
            setTimeout(() => kit.call('items/add', {text: 'evt'}), 300);  // let the SSE stream connect
        })""")
        self.assertEqual(len(got), 1)  # the cancelled handler never ran
        self.assertRegex(got[0], r"^b\d+$")

    def test_layout_utilities(self):
        style = self.page.evaluate("""(() => { const d = document.createElement('div'); d.className = 'k-row k-gap-4';
            document.body.append(d); const s = getComputedStyle(d); return [s.display, s.alignItems, s.columnGap]; })()""")
        self.assertEqual(style, ["flex", "center", "16px"])


if __name__ == "__main__":
    unittest.main()
