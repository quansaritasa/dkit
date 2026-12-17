"""Browser tests for kit.js + kit.css, run against the template app's dev server.

    pip install playwright && playwright install chromium
    python3 -m unittest discover -s tests -p "*_test.py"

Covers the http transport only; the Wails transport needs a real desktop build.
"""
import os
import re
import subprocess
import tempfile
import unittest
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent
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
        self.assertEqual(self.page.locator("dialog").count(), 0)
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


class Gallery(Server):
    """Every control on /gallery.html: behaviour, states and effects."""

    def setUp(self):
        self.page = self.browser.new_page(viewport={"width": 1280, "height": 900})
        self.errors = []
        self.page.on("pageerror", lambda e: self.errors.append(str(e)))
        self.page.goto(self.url.replace("/#", "/gallery.html#"))
        self.page.wait_for_selector("#c-scatter svg")

    def test_all_charts_render(self):
        for c in ["c-line", "c-area", "c-bar", "c-stacked", "c-hbar", "c-donut", "c-pie", "c-scatter"]:
            self.assertEqual(self.page.locator(f"#{c} svg[role=img]").count(), 1, c)
        self.assertEqual(self.page.locator("#c-bar .k-chart-bar").count(), 8)
        self.assertEqual(self.page.locator("#c-donut .k-chart-slice").count(), 4)
        self.assertEqual(self.page.locator("#c-line .k-chart-legend-item").count(), 3)
        self.assertEqual(self.page.locator("#c-area .k-chart-legend:not([hidden])").count(), 0)  # one series: no legend box

    def test_chart_tooltip_and_legend_toggle(self):
        self.page.locator("#c-line").scroll_into_view_if_needed()
        box = self.page.locator("#c-line svg").bounding_box()
        self.page.mouse.move(box["x"] + box["width"] * 0.5, box["y"] + box["height"] * 0.5)
        self.page.wait_for_selector("#c-line .k-chart-tip[data-show]")
        self.assertEqual(self.page.locator("#c-line .k-chart-tip-row").count(), 3)
        self.page.click("#c-line .k-chart-legend-item >> nth=1")
        self.assertEqual(self.page.locator("#c-line .k-chart-line").count(), 2)
        self.assertEqual(self.page.locator("#c-line .k-chart-legend-item[aria-pressed=false]").count(), 1)

    def test_chart_colors_follow_theme_tokens(self):
        fill = self.page.locator("#c-bar .k-chart-bar >> nth=0").get_attribute("fill")
        self.assertEqual(fill, "var(--k-chart-1)")

    def test_dropdown_menu_keyboard(self):
        self.page.locator("#demo-dropdown").scroll_into_view_if_needed()
        self.page.click("#demo-dropdown")
        self.page.wait_for_selector(".k-menu")
        self.assertEqual(self.page.get_attribute("#demo-dropdown", "aria-expanded"), "true")
        for _ in range(4):
            self.page.keyboard.press("ArrowDown")
        self.page.keyboard.press("Enter")
        self.page.wait_for_selector(".k-toast:has-text('Picked dup')")
        self.assertEqual(self.page.locator(".k-menu").count(), 0)
        self.page.click("#demo-dropdown")
        self.page.keyboard.press("Escape")
        self.assertEqual(self.page.locator(".k-menu").count(), 0)
        # second click on trigger toggles the menu closed
        self.page.click("#demo-dropdown")
        self.page.wait_for_selector(".k-menu")
        self.page.click("#demo-dropdown")
        self.assertEqual(self.page.locator(".k-menu").count(), 0)

    def test_button_tooltip_not_clipped_by_overflow(self):
        ov = self.page.evaluate("getComputedStyle(document.querySelector('button[data-tip]')).overflow")
        self.assertEqual(ov, "visible")
        self.page.dispatch_event("#demo-ripple", "pointerdown", {"clientX": 5, "clientY": 5})
        self.assertEqual(self.page.evaluate("getComputedStyle(document.querySelector('#demo-ripple')).overflow"), "visible")

    def test_context_menu(self):
        self.page.locator("#demo-context").scroll_into_view_if_needed()
        self.page.click("#demo-context", button="right")
        self.page.click(".k-menu-item:has-text('Rename')")
        self.page.wait_for_selector(".k-toast:has-text('Context: rename')")

    def test_datepicker_and_calendar(self):
        self.page.locator("#demo-datepicker").scroll_into_view_if_needed()
        self.page.click("#demo-datepicker")
        self.page.wait_for_selector(".k-popover .k-calendar")
        self.assertEqual(self.page.evaluate("document.activeElement.dataset.date"), "2026-12-03")
        self.page.keyboard.press("ArrowRight")
        self.page.keyboard.press("PageDown")
        self.assertEqual(self.page.evaluate("document.activeElement.dataset.date"), "2027-01-04")
        self.page.keyboard.press("Enter")
        self.page.wait_for_selector(".k-toast:has-text('Date: 2027-01-04')")
        self.assertEqual(self.page.locator(".k-popover").count(), 0)
        self.assertEqual(self.page.evaluate("document.getElementById('demo-datepicker').value"), "2027-01-04")
        self.page.click("#demo-calendar [data-date='2026-12-10']")
        self.page.hover("#demo-calendar [data-date='2026-12-15']")
        self.assertEqual(self.page.locator("#demo-calendar [data-in]").count(), 0)  # single mode: hover never previews a span
        self.assertEqual(self.page.evaluate("document.getElementById('demo-calendar').value"), "2026-12-10")
        self.page.click("#demo-calendar [aria-label='Next']")
        self.assertIn("January", self.page.inner_text("#demo-calendar .k-calendar-title"))
        # title -> months -> years -> pick year -> pick month -> days
        self.page.click("#demo-calendar .k-calendar-title")
        self.assertEqual(self.page.inner_text("#demo-calendar .k-calendar-title"), "2027")
        self.page.click("#demo-calendar [aria-label='Previous']")
        self.page.click("#demo-calendar .k-calendar-title")
        self.assertEqual(self.page.inner_text("#demo-calendar .k-calendar-title"), "2016 \u2013 2027")
        self.page.click("#demo-calendar [data-pick='2020']")
        self.page.click("#demo-calendar [data-pick='4']")
        self.assertEqual(self.page.inner_text("#demo-calendar .k-calendar-title"), "May 2020")
        self.assertEqual(self.page.locator("#demo-calendar .k-calendar-days:visible").count(), 1)
        # today button: back to the current month, focus on today, nothing selected
        self.page.click("#demo-calendar [aria-label='Today']")
        now = self.page.evaluate("new Intl.DateTimeFormat(undefined, { month: 'long', year: 'numeric' }).format(new Date())")
        self.assertEqual(self.page.inner_text("#demo-calendar .k-calendar-title"), now)
        self.assertEqual(self.page.evaluate("document.activeElement.getAttribute('aria-current')"), "date")
        self.assertEqual(self.page.evaluate("document.getElementById('demo-calendar').value"), "2026-12-10")

    def test_disabled_ranges_and_daterange(self):
        # disabled on datepicker: range + single day, picking one does nothing
        self.page.locator("#demo-datepicker").scroll_into_view_if_needed()
        self.page.click("#demo-datepicker")
        for d in ["2026-12-24", "2026-12-26", "2026-12-31"]:
            self.assertEqual(self.page.locator(f".k-popover [data-date='{d}']").get_attribute("aria-disabled"), "true", d)
        self.assertIsNone(self.page.locator(".k-popover [data-date='2026-12-23']").get_attribute("aria-disabled"))
        self.page.click(".k-popover [data-date='2026-12-25']", force=True)
        self.assertEqual(self.page.locator(".k-popover").count(), 1)
        self.assertEqual(self.page.evaluate("document.getElementById('demo-datepicker').value"), "2026-12-03")
        self.page.keyboard.press("Escape")
        self.assertEqual(self.page.evaluate("document.activeElement.id"), "demo-datepicker")  # Esc returns focus to the trigger
        self.assertEqual(self.page.locator("#demo-calendar [role=grid] > [role=row]").count(), 6)
        self.assertEqual(self.page.evaluate("""async () => { const k = await import('/kit/kit.js'); return k.datepicker({ value: '2026-02-31' }).value; }"""), None)  # rolled-over day rejected
        # function rule and open-ended pair
        off = self.page.evaluate("""async () => { const kit = await import('/kit/kit.js'); const c = kit.calendar({ value: '2026-12-03', disabled: [(s) => s.endsWith('-15'), [null, '2026-12-01']] });
          document.body.append(c); const r = ['2026-12-15', '2026-12-01', '2026-12-02'].map((d) => c.querySelector(`[data-date='${d}']`).getAttribute('aria-disabled')); c.remove(); return r; }""")
        self.assertEqual(off, ["true", "true", None])
        # daterange: pick, reversed pick is sorted, and a range can't cross a disabled day
        self.page.locator("#demo-daterange").scroll_into_view_if_needed()
        self.page.click("#demo-daterange")
        self.page.click(".k-popover [data-date='2026-12-18']")
        self.assertEqual(self.page.locator(".k-popover").count(), 1)
        self.page.hover(".k-popover [data-date='2026-12-21']")
        self.assertEqual(self.page.locator(".k-popover [data-in]").count(), 3)
        self.page.click(".k-popover [data-date='2026-12-14']")
        self.page.wait_for_selector(".k-toast:has-text('Range: 2026-12-14 to 2026-12-18')")
        self.assertEqual(self.page.evaluate("document.getElementById('demo-daterange').value"), ["2026-12-14", "2026-12-18"])
        self.assertIn("\u2013", self.page.inner_text("#demo-daterange"))
        self.page.click("#demo-daterange")
        self.page.click(".k-popover [data-date='2026-12-20']")
        self.assertIsNone(self.page.locator(".k-popover [data-date='2026-12-23']").get_attribute("aria-disabled"))
        self.assertEqual(self.page.locator(".k-popover [data-date='2026-12-27']").get_attribute("aria-disabled"), "true")
        self.page.keyboard.press("Escape")
        self.assertEqual(self.page.evaluate("document.getElementById('demo-daterange').value"), ["2026-12-14", "2026-12-18"])

    def test_combobox_multi_search(self):
        self.page.locator("#demo-combo-multi").scroll_into_view_if_needed()
        self.page.click("#demo-combo-multi")
        self.page.keyboard.type("ru")
        self.assertEqual(self.page.locator(".k-menu-item").count(), 1)
        self.page.keyboard.press("Enter")
        self.page.keyboard.press("Escape")
        self.assertEqual(self.page.evaluate("document.getElementById('demo-combo-multi').value"), ["Go", "C#", "Rust"])
        self.page.click("#demo-combo-multi .k-chip-remove >> nth=0")
        self.assertEqual(self.page.evaluate("document.getElementById('demo-combo-multi').value"), ["C#", "Rust"])
        self.assertEqual(self.page.get_attribute("#demo-combo-multi", "aria-haspopup"), "listbox")
        self.page.evaluate("document.getElementById('demo-combo-multi').value = null")
        self.assertEqual(self.page.evaluate("document.getElementById('demo-combo-multi').value"), [])

    def test_toggle_swap_segmented(self):
        self.page.click("#demo-toggle")
        self.assertEqual(self.page.get_attribute("#demo-toggle", "aria-pressed"), "true")
        self.page.click("#demo-swap")
        self.assertEqual(self.page.get_attribute("#demo-swap", "aria-pressed"), "true")
        self.page.click("#demo-seg .k-seg-item >> nth=2")
        pressed = self.page.eval_on_selector_all("#demo-seg .k-seg-item", "xs => xs.map(x => x.getAttribute('aria-pressed'))")
        self.assertEqual(pressed, ["false", "false", "true"])
        self.page.wait_for_selector(".k-toast:has-text('Range: month')")

    def test_ripple_effect_class_and_theme_override(self):
        self.page.dispatch_event("#demo-ripple", "pointerdown", {"clientX": 5, "clientY": 5})
        self.assertEqual(self.page.locator("#demo-ripple .k-ripple").count(), 1)
        self.page.dispatch_event("#demo-fx-none", "pointerdown")
        self.assertEqual(self.page.locator("#demo-fx-none .k-ripple").count(), 0)
        # a theme turns the effect on for every button by setting the token on the control class
        self.page.add_style_tag(content=".k-btn { --k-fx-ripple: 1 }")
        self.page.dispatch_event("#demo-toggle", "pointerdown")
        self.assertEqual(self.page.locator("#demo-toggle .k-ripple").count(), 1)
        self.page.dispatch_event("#demo-fx-none", "pointerdown")  # k-fx-none still wins on that element
        self.assertEqual(self.page.locator("#demo-fx-none .k-ripple").count(), 0)

    def test_effect_tokens_reach_computed_style(self):
        press = self.page.evaluate("getComputedStyle(document.querySelector('#demo-fx-none')).getPropertyValue('--k-fx-press').trim()")
        self.assertEqual(press, "1")
        lift = self.page.evaluate("getComputedStyle(document.querySelector('.k-fx-lift')).getPropertyValue('--k-fx-lift').trim()")
        self.assertEqual(lift, "-2px")

    def test_item_hover_variants(self):
        get = lambda c: self.page.evaluate("c => { const s = getComputedStyle(document.querySelector(c)); return [s.getPropertyValue('--k-item-x').trim() || '0px', s.getPropertyValue('--k-item-y').trim() || '0px'] }", c)
        plain = "button.k-item:not([class*=k-item-])"
        self.assertEqual(get(plain), ["0px", "0px"])
        self.assertEqual(get(".k-item-raise"), ["0px", "-2px"])
        self.assertEqual(get(".k-item-slide"), ["2px", "0px"])
        self.assertEqual(get(".k-item-raise-left"), ["-2px", "-2px"])
        self.page.hover(plain)  # movement is opt-in: a plain row gets no transform at all
        self.assertEqual(self.page.evaluate("c => getComputedStyle(document.querySelector(c)).transform", plain), "none")

    def test_busy_state(self):
        b = self.page.locator("button:has-text('Save')").first
        b.click()
        self.assertEqual(b.get_attribute("aria-busy"), "true")
        self.page.wait_for_selector(".k-toast:has-text('Saved')")
        self.assertIsNone(b.get_attribute("aria-busy"))

    def test_range_fill_and_rating(self):
        self.page.fill("#demo-range", "80")
        self.assertEqual(self.page.evaluate("document.getElementById('demo-range').style.getPropertyValue('--k-range-pct')"), "80%")
        self.page.click("#demo-rating .k-rating-star >> nth=4")
        self.assertEqual(self.page.evaluate("document.getElementById('demo-rating').value"), 5)

    def test_table_sort_and_tabs(self):
        runs = "#demo-table th:has-text('Runs')"
        for sort, first in (("descending", "Grace"), ("ascending", "Linus"), ("none", "Ada")):
            self.page.click(runs)
            self.assertEqual(self.page.get_attribute(runs, "aria-sort"), sort)
            self.assertIn(first, self.page.inner_text("#demo-table tbody tr >> nth=0"))
        tab = self.page.locator(".k-tabs:not(.k-tabs-pills):not(.k-tabs-boxed) .k-tab >> nth=1")
        tab.click()
        self.assertEqual(tab.get_attribute("aria-selected"), "true")
        self.page.keyboard.press("ArrowRight")
        self.assertEqual(self.page.locator(".k-tabs:not(.k-tabs-pills):not(.k-tabs-boxed) .k-tab >> nth=2").get_attribute("aria-selected"), "true")

    def test_dialog_drawer_switch(self):
        self.page.click("#demo-dialog")
        self.page.click("dialog[open] .k-btn:has-text('CSV')")
        self.page.wait_for_selector(".k-toast:has-text('Export csv')")
        self.page.click("#demo-drawer")
        self.page.wait_for_selector(".k-drawer[open]")
        self.page.keyboard.press("Escape")
        self.page.wait_for_selector(".k-drawer", state="detached")
        self.page.click("#demo-switch")
        self.assertFalse(self.page.is_checked("#demo-switch"))

    def test_sidebar_collapse(self):
        sb = self.page.locator("#demo-sidebar")
        full = sb.bounding_box()["width"]
        self.page.click("#demo-sidebar-toggle")
        self.page.wait_for_function("document.querySelector('#demo-sidebar').getBoundingClientRect().width < %f" % (full / 2))
        self.assertIsNotNone(sb.get_attribute("data-collapsed"))
        self.assertEqual(self.page.get_attribute("#demo-sidebar-toggle", "aria-expanded"), "false")
        self.assertEqual(self.page.get_attribute("#demo-sidebar .k-sidenav-item", "data-tip"), "Dashboard")
        self.page.click("#demo-sidebar-toggle")
        self.page.wait_for_function("document.querySelector('#demo-sidebar').getBoundingClientRect().width > %f" % (full - 2))
        self.assertIsNone(sb.get_attribute("data-collapsed"))

    def test_sidebar_gap_and_resize(self):
        sb, body = self.page.locator("#demo-sidebar"), self.page.locator("#demo-sidebar ~ .k-card")
        sb.scroll_into_view_if_needed()  # mouse events only land inside the viewport
        self.assertGreater(body.bounding_box()["x"] - (sb.bounding_box()["x"] + sb.bounding_box()["width"]), 4)
        g = self.page.locator("#demo-sidebar .k-sidebar-grip").bounding_box()
        x, y = g["x"] + g["width"] / 2, g["y"] + g["height"] / 2
        full = sb.bounding_box()["width"]
        self.page.mouse.move(x, y); self.page.mouse.down(); self.page.mouse.move(x + 60, y, steps=5); self.page.mouse.up()
        self.assertGreater(sb.bounding_box()["width"], full + 40)
        g = self.page.locator("#demo-sidebar .k-sidebar-grip").bounding_box()
        self.page.mouse.move(g["x"] + 2, y); self.page.mouse.down(); self.page.mouse.move(sb.bounding_box()["x"] + 10, y, steps=5); self.page.mouse.up()
        self.assertIsNotNone(sb.get_attribute("data-collapsed"))

    def test_dropdown_submenu(self):
        self.page.locator("#demo-dropdown").scroll_into_view_if_needed()
        self.page.click("#demo-dropdown")
        self.page.hover(".k-menu-item:has-text('Help')")
        self.page.wait_for_selector("[data-k-sub] .k-menu-item:has-text('Help center')")
        self.page.hover(".k-menu-item:has-text('History')")
        self.page.wait_for_selector("[data-k-sub] .k-menu-item:has-text('Show full history')")
        self.page.hover(".k-menu-item:has-text('Your account')")
        self.page.wait_for_selector("[data-k-sub] .k-menu-item:has-text('Sign in')")
        self.page.hover(".k-menu-item:has-text('Open')")
        self.page.wait_for_selector("[data-k-sub]", state="detached")
        self.page.click(".k-menu-item:has-text('Help')")
        self.page.click("[data-k-sub] .k-menu-item:has-text('Help center')")
        self.page.wait_for_selector(".k-toast:has-text('Picked center')")
        self.assertEqual(self.page.locator(".k-menu").count(), 0)

    def test_settings_window(self):
        self.page.click("#demo-settings")
        self.page.wait_for_selector(".k-win .k-win-pane")
        box = self.page.locator(".k-win")
        self.page.wait_for_timeout(400)
        r = box.bounding_box()
        vw = self.page.viewport_size
        self.assertAlmostEqual(r["x"] + r["width"] / 2, vw["width"] / 2, delta=2)
        self.page.click(".k-win-nav .k-sidenav-item:has-text('Appearance')")
        self.page.wait_for_selector(".k-win-pane h2:has-text('Appearance')")
        self.page.click(".k-win-user")
        self.page.wait_for_selector(".k-win-pane h2:has-text('Account')")
        self.page.mouse.move(r["x"] + 40, r["y"] + 20)
        self.page.mouse.down()
        self.page.mouse.move(r["x"] + 140, r["y"] + 70)
        self.page.mouse.up()
        r2 = box.bounding_box()
        self.assertAlmostEqual(r2["x"] - r["x"], 100, delta=2)
        self.page.click(".k-win-head .k-btn >> nth=0")
        self.assertTrue(box.evaluate("e => e.hasAttribute('data-max')"))
        self.page.click(".k-win-head .k-btn >> nth=0")
        self.assertFalse(box.evaluate("e => e.hasAttribute('data-max')"))
        self.page.click(".k-win-head .k-btn >> nth=1")
        self.page.wait_for_selector(".k-win-layer", state="detached")

    def test_edge_cases_chart_table_nan_popover_toast_rating_pagination(self):
        out = self.kit("""(() => {
            const box = document.createElement('div');
            document.body.append(box);
            // chart table with null gap must show em-dash, never NaN; zero-sum donut shows 0
            kit.chart(box, { type: 'line', labels: ['A', 'B'], series: [{ name: 'S', data: [10, null] }] });
            const tableText = box.querySelector('table').textContent;
            const dbox = document.createElement('div');
            document.body.append(dbox);
            kit.chart(dbox, { type: 'donut', series: [{ name: 'Empty', value: 0 }] });
            const donutCenter = dbox.querySelector('.k-chart-center').textContent;
            // popover close is idempotent
            let closes = 0;
            const close = kit.popover(document.body, 'hi', { onClose: () => closes++ });
            close(); close();
            // rating .value setter works
            const r = kit.rating({ value: 2 });
            r.value = 4;
            const rVal = r.value;
            // pagination with 0 pages disables Next
            const p = kit.pagination({ pages: 0 });
            const nextDisabled = p.querySelector('button[aria-label="Next"]').disabled;
            // fmtDur handles NaN safely
            const dur = kit.fmtDur(NaN);
            return { tableText, donutCenter, closes, rVal, nextDisabled, dur };
        })()""")
        self.assertNotIn("NaN", out["tableText"])
        self.assertIn("—", out["tableText"])
        self.assertEqual(out["donutCenter"], "0")
        self.assertEqual(out["closes"], 1)
        self.assertEqual(out["rVal"], 4)
        self.assertTrue(out["nextDisabled"])
        self.assertEqual(out["dur"], "0:00")

    def test_optional_packs_md_editor_and_ui_inspector(self):
        self.page.wait_for_selector("#demo-markdown .md-editor table")
        self.assertIn("kit.markdown", self.page.inner_text("#demo-markdown"))
        self.assertTrue(self.page.evaluate("Boolean(window.UIInspector && typeof window.UIInspector.toggle === 'function')"))
        self.page.click("#demo-inspect")
        self.assertTrue(self.page.evaluate("window.UIInspector.isOn()"))
        self.page.keyboard.press("Escape")
        self.assertFalse(self.page.evaluate("window.UIInspector.isOn()"))
        mac = self.page.evaluate("/mac/i.test((navigator.userAgentData && navigator.userAgentData.platform) || navigator.platform)")
        self.page.keyboard.press(("Meta" if mac else "Control") + "+Shift+Comma")  # upstream default shortcut, no kit override
        self.assertTrue(self.page.evaluate("window.UIInspector.isOn()"))
        self.page.keyboard.press("Escape")


FAKE_ELECTRON = """
window.__events = {};
const items = [{ text: 'one', status: 'done' }];
window.dkit = {
  call: async (method, argsJSON) => {
    const a = JSON.parse(argsJSON);
    if (method === 'items') return JSON.stringify(items);
    if (method === 'items/add') {
      if (!String(a.text || '').trim()) throw new Error("Error invoking remote method 'dkit:call': Error: text is empty");
      items.push({ text: a.text, status: 'new' });
      setTimeout(() => (window.__events['items:changed'] || []).forEach((cb) => cb(items.length)), 10);
      return JSON.stringify(items);
    }
    throw new Error("Error invoking remote method 'dkit:call': Error: unknown method \\"" + method + "\\"");
  },
  on: (name, cb) => { (window.__events[name] = window.__events[name] || []).push(cb); },
};
"""

FAKE_TAURI = """
window.__listeners = {};
const items = [{ text: 'one', status: 'done' }, { text: 'two', status: 'new' }];
window.__TAURI__ = {
  core: { invoke: async (cmd, { method, args }) => {
    if (cmd !== 'dkit_call') throw 'wrong command ' + cmd;
    const a = JSON.parse(args);
    if (method === 'items') return JSON.stringify(items);
    if (method === 'items/add') { if (!String(a.text || '').trim()) throw 'text is empty'; items.push({ text: a.text, status: 'new' });
      setTimeout(() => (window.__listeners['items:changed'] || []).forEach((cb) => cb({ payload: items.length })), 10); return JSON.stringify(items); }
    throw 'unknown method "' + method + '"';
  } },
  event: { listen: async (name, cb) => { (window.__listeners[name] = window.__listeners[name] || []).push(cb); return () => {}; } },
};
"""


class Hosts(Server):
    """kit.js picks the Electron preload or Tauri global before the Go transport and speaks the same contract."""

    def open_with(self, script):
        self.page = self.browser.new_page()
        self.errors = []
        self.requests = []
        self.page.on("pageerror", lambda e: self.errors.append(str(e)))
        self.page.on("request", lambda r: self.requests.append(r.url))
        self.page.add_init_script(script)
        self.page.goto(self.url)
        self.page.wait_for_selector(".k-item")

    def check_host(self, name, start_count):
        self.assertEqual(self.kit("await kit.transportName()"), name)
        self.assertEqual(self.page.locator(".k-item").count(), start_count)
        self.assertEqual(self.kit("await kit.call('items/add', {text: ' '}).then(() => 'ok', e => e.message)"), "text is empty")
        self.assertIn("unknown method", self.kit("await kit.call('nope').then(() => 'ok', e => e.message)"))
        got = self.kit("""await new Promise((resolve) => { kit.on('items:changed', (n) => resolve(n)); kit.call('items/add', {text: 'evt'}); })""")
        self.assertEqual(got, start_count + 1)
        self.assertFalse(any(u.endswith("/kit/transport.js") for u in self.requests), "Go transport must not be fetched")

    def test_electron_preload(self):
        self.open_with(FAKE_ELECTRON)
        self.check_host("electron", 1)

    def test_tauri_global(self):
        self.open_with(FAKE_TAURI)
        self.check_host("tauri", 2)

    def test_set_transport_wins(self):
        self.open_with("")
        name = self.kit("""(kit.setTransport({ name: 'custom', call: async (m) => [{ text: m, status: 'info' }], listen() {} }), await kit.transportName())""")
        self.assertEqual(name, "custom")
        self.assertEqual(self.kit("await kit.call('hello')"), [{"text": "hello", "status": "info"}])


if __name__ == "__main__":
    unittest.main()
