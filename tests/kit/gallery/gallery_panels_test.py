"""Gallery effects, table, tabs, dialogs, sidebar, settings window, edge cases and optional packs.

Run: python3 -m unittest tests.kit.gallery_panels_test   (needs playwright and Go)
"""
import unittest

from server import Server


class GalleryPanels(Server):
    """Gallery effects, table, tabs, dialogs, sidebar, settings window, edge cases and optional packs."""

    def setUp(self):
        self.page = self.browser.new_page(viewport={"width": 1280, "height": 900})
        self.errors = []
        self.page.on("pageerror", lambda e: self.errors.append(str(e)))
        self.page.goto(self.url.replace("/#", "/gallery.html#"))
        self.page.wait_for_selector("#c-scatter svg")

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


    def test_settings_window(self):
        self.page.click("#demo-settings")
        self.page.wait_for_selector(".k-win .k-win-pane")
        box = self.page.locator(".k-win")
        self.page.wait_for_timeout(400)
        r = box.bounding_box()
        vw = self.page.viewport_size
        self.assertAlmostEqual(r["x"] + r["width"] / 2, vw["width"] / 2, delta=2)
        self.page.click(".k-win-nav .k-sidenav-item:has-text('Appearance')")
        self.page.wait_for_selector(".k-win-nav .k-sidenav-item[aria-current='page']:has-text('Appearance')")
        self.page.click(".k-win-user")
        self.page.wait_for_selector(".k-win-user[aria-current='page']")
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


if __name__ == "__main__":
    unittest.main()
