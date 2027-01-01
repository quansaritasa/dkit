"""Gallery date pickers, combobox, toggles, range and rating on /gallery.html.

Run: python3 -m unittest tests.kit.gallery_inputs_test   (needs playwright and Go)
"""
import unittest

from server import Server


class GalleryInputs(Server):
    """Gallery date pickers, combobox, toggles, range and rating on /gallery.html."""

    def setUp(self):
        self.page = self.browser.new_page(viewport={"width": 1280, "height": 900})
        self.errors = []
        self.page.on("pageerror", lambda e: self.errors.append(str(e)))
        self.page.goto(self.url.replace("/#", "/gallery.html#"))
        self.page.wait_for_selector("#c-scatter svg")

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


    def test_range_fill_and_rating(self):
        self.page.fill("#demo-range", "80")
        self.assertEqual(self.page.evaluate("document.getElementById('demo-range').style.getPropertyValue('--k-range-pct')"), "80%")
        self.page.click("#demo-rating .k-rating-star >> nth=4")
        self.assertEqual(self.page.evaluate("document.getElementById('demo-rating').value"), 5)


if __name__ == "__main__":
    unittest.main()
