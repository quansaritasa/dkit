"""Layout recipes page (gallery-recipes.html): each recipe renders without overflow at compact, medium and expanded widths,
in light and dark and under the mac scale; each has a Copy button that puts its markup on the clipboard.

Run: cd tests && python3 -m unittest gallery_recipes_test   (needs playwright and Go)
"""
import unittest

from server import Server

WIDTHS = {"compact": 480, "medium": 800, "expanded": 1280}
# Per recipe: the recipe's frame and every descendant stay inside the frame's own width.
OVERFLOW = """(id) => {
  const frame = document.querySelector('#' + id + ' .k-split-box'), box = frame.getBoundingClientRect();
  const bad = [...frame.querySelectorAll('[data-src] *')].filter((e) => { const r = e.getBoundingClientRect(); return r.width && getComputedStyle(e).visibility !== 'hidden' && (r.right > box.right + 1 || r.left < box.left - 1); });
  return { frame: frame.scrollWidth - frame.clientWidth, page: document.documentElement.scrollWidth - innerWidth, bad: bad.map((e) => e.className || e.tagName) };
}"""


class Recipes(Server):
    def setUp(self):
        self.page = self.browser.new_page(viewport={"width": 1280, "height": 900})
        self.errors = []
        self.page.on("pageerror", lambda e: self.errors.append(str(e)))
        self.page.goto(self.url.replace("/#", "/gallery-recipes.html#"))
        self.page.wait_for_selector("#r-dash .k-btn .k-icon")

    def tearDown(self):
        self.page.close()
        self.assertEqual(self.errors, [])

    def ids(self):
        return self.page.evaluate("[...document.querySelectorAll('[data-recipe]')].map((r) => r.id)")

    def check(self, label):
        for size, w in WIDTHS.items():
            self.page.set_viewport_size({"width": w, "height": 900})
            self.page.wait_for_timeout(600)  # the drawer slides out before it turns hidden
            for rid in self.ids():
                got = self.page.evaluate(OVERFLOW, rid)
                self.assertEqual((got["frame"], got["page"], got["bad"]), (0, 0, []), f"{rid} at {size} ({label})")

    def test_five_recipes_no_overflow(self):
        self.assertEqual(len(self.ids()), 5)
        self.check("light")

    def test_dark_theme(self):
        self.page.click("#theme-toggle")
        self.assertTrue(self.page.evaluate("document.documentElement.dataset.theme !== 'light'"))
        self.check("dark")

    def test_mac_scale(self):
        self.page.evaluate("document.documentElement.dataset.os = 'mac'")
        self.check("mac")

    def test_copy_puts_markup_on_clipboard(self):
        self.page.context.grant_permissions(["clipboard-read", "clipboard-write"])
        self.page.click("#r-form [data-src] ~ * , #r-form .k-btn")
        self.page.wait_for_function("document.querySelector('#r-form .k-btn').textContent.includes('Copied')")
        self.assertIn('class="k-card k-pad k-form-h"', self.page.evaluate("navigator.clipboard.readText()"))

    def test_dashboard_stats_line_up(self):
        tops = self.page.evaluate("[...document.querySelectorAll('#r-dash .k-stat-value')].map((e) => e.getBoundingClientRect().top)")
        self.assertTrue(all(abs(t - tops[0]) < 1 for t in tops))

    def test_settings_controls_sit_beside_their_titles(self):
        rows = self.page.evaluate("""[...document.querySelectorAll('#r-settings .k-set-row')].map((r) => {
          const t = r.querySelector('.k-set-title').getBoundingClientRect(), c = r.querySelector('.k-set-control').getBoundingClientRect();
          return { beside: c.left >= t.right, sameRow: Math.abs((c.top + c.bottom) / 2 - (t.top + t.bottom) / 2) < 8 };
        })""")
        self.assertEqual(len(rows), 2)
        self.assertTrue(all(r["beside"] and r["sameRow"] for r in rows), rows)

    def test_shell_nav_is_reachable_in_drawer_and_rail(self):
        size = """(w) => new Promise((r) => { document.querySelector('#r-shell .k-split-box').style.width = w; requestAnimationFrame(() => requestAnimationFrame(r)); })"""
        self.page.evaluate(size, "45rem")
        self.assertEqual(self.page.get_attribute("#r-shell .k-shell", "data-mode"), "rail")
        self.assertGreater(self.page.evaluate("document.querySelector('#r-shell .k-sidenav-item svg').getBoundingClientRect().width"), 0, "rail shows no icons")
        self.page.evaluate(size, "30rem")
        self.assertEqual(self.page.get_attribute("#r-shell .k-shell", "data-mode"), "drawer")
        self.page.click("#r-shell [data-k-sidebar-toggle]")
        self.assertTrue(self.page.evaluate("document.getElementById('r-shell-nav').hasAttribute('data-open')"), "toggle does not open the drawer")


if __name__ == "__main__":
    unittest.main()
