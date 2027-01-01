"""Gallery charts, dropdown menus, tooltips and the context menu on /gallery.html.

Run: python3 -m unittest tests.kit.gallery_charts_menus_test   (needs playwright and Go)
"""
import unittest

from server import Server


class GalleryChartsMenus(Server):
    """Gallery charts, dropdown menus, tooltips and the context menu on /gallery.html."""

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


if __name__ == "__main__":
    unittest.main()
