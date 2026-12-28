"""kit.emptyState: parts, optional action, centring, token colour, destroy, gallery entry.

Run: cd tests && python3 -m unittest emptystate_test   (needs playwright; no Go needed)
"""
import unittest

from kitpage import WEB, KitPage

ROOT = WEB.parent
SETUP = """() => { document.body.innerHTML = '<div id="b" style="width:400px;height:300px"></div>';
  return import('/kit/kit.js').then(k => { window.kit = k; }); }"""
FULL = "kit.emptyState('#b', { icon: 'search', title: 'No results', detail: 'Try again.', action: { label: 'Reset', onClick() { window.hit = 1; } } })"


class EmptyState(KitPage):
    def setUp(self):
        super().setUp()
        self.page.evaluate(SETUP)

    def test_parts(self):
        self.page.evaluate(FULL)
        self.assertEqual(self.page.inner_text(".k-empty-state-title"), "No results")
        self.assertEqual(self.page.inner_text(".k-empty-state-detail"), "Try again.")
        self.assertEqual(self.page.get_attribute(".k-empty-state-symbol", "aria-hidden"), "true")
        self.assertEqual(self.page.locator(".k-empty-state-symbol .k-icon").count(), 1)

    def test_action_click(self):
        self.page.evaluate(FULL)
        self.page.click(".k-empty-state-action")
        self.assertEqual(self.page.evaluate("window.hit"), 1)

    def test_no_action_no_button(self):
        self.page.evaluate("kit.emptyState('#b', { title: 'T' })")
        self.assertEqual(self.page.locator(".k-btn").count(), 0)

    def test_text_symbol(self):
        self.page.evaluate("kit.emptyState('#b', { symbol: 'X', title: 'T' })")
        self.assertEqual(self.page.inner_text(".k-empty-state-symbol"), "X")

    def test_centred_in_container(self):
        self.page.evaluate("kit.emptyState('#b', { icon: 'search', title: 'T' })")
        st = self.page.evaluate("""() => { const b = document.getElementById('b').getBoundingClientRect();
          const t = document.querySelector('.k-empty-state-title').getBoundingClientRect();
          return [Math.abs((t.left + t.width / 2) - (b.left + b.width / 2)) < 2, t.top > b.top && t.bottom < b.bottom]; }""")
        self.assertEqual(st, [True, True])

    def test_colour_follows_token(self):
        self.page.evaluate("kit.emptyState('#b', { title: 'T', detail: 'D' })")
        self.page.evaluate("document.documentElement.style.setProperty('--k-empty-ink', 'rgb(1, 2, 3)')")
        self.page.evaluate("() => Promise.all(document.getAnimations().map(a => a.finished))")
        self.assertEqual(self.page.evaluate("getComputedStyle(document.querySelector('.k-empty-state')).color"), "rgb(1, 2, 3)")

    def test_destroy(self):
        self.page.evaluate("kit.emptyState('#b', { title: 'T' }).destroy()")
        self.assertEqual(self.page.locator(".k-empty-state").count(), 0)

    def test_gallery_entry(self):
        html = (ROOT / "templates/wails/web/gallery.html").read_text(encoding="utf-8")
        self.assertIn('id="emptystate-demo"', html)


if __name__ == "__main__":
    unittest.main()
