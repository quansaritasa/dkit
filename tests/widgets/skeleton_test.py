"""kit.skeleton: block sizing, lines variant, aria-hidden + aria-busy, reduced-motion shimmer, token colour, gallery entry.

Run: cd tests && python3 -m unittest skeleton_test   (needs playwright; no Go needed)
"""
import unittest

from kitpage import WEB, KitPage

ROOT = WEB.parent
SETUP = """() => { document.body.innerHTML = '<div id="b"></div>';
  return import('/kit/kit.js').then(k => { window.kit = k; }); }"""
SETTLE = "() => Promise.all(document.getAnimations().map(a => a.finished))"  # skins ease colour changes with transitions


class Skeleton(KitPage):
    def setUp(self):
        super().setUp()
        self.page.evaluate(SETUP)

    def test_block_size_and_radius(self):
        self.page.evaluate("kit.skeleton('#b', { width: 80, height: 20, radius: 10 })")
        st = self.page.evaluate("() => { const c = getComputedStyle(document.querySelector('.k-skeleton')); return [c.width, c.height, c.borderTopLeftRadius]; }")
        self.assertEqual(st, ["80px", "20px", "10px"])

    def test_lines_variant(self):
        self.page.evaluate("kit.skeleton('#b', { variant: 'lines', count: 4, lineHeight: 12, gap: 8 })")
        self.assertEqual(self.page.locator(".k-skeleton-lines > .k-skeleton").count(), 4)
        st = self.page.evaluate("() => { const l = document.querySelector('.k-skeleton-lines'); return [getComputedStyle(l).rowGap, getComputedStyle(l.firstChild).height]; }")
        self.assertEqual(st, ["8px", "12px"])

    def test_lines_count_clamped(self):
        self.page.evaluate("kit.skeleton('#b', { variant: 'lines', count: 99 })")
        self.assertEqual(self.page.locator(".k-skeleton").count(), 20)

    def test_aria_hidden_and_busy(self):
        self.page.evaluate("window.s = kit.skeleton('#b')")
        self.assertEqual(self.page.get_attribute(".k-skeleton", "aria-hidden"), "true")
        self.assertEqual(self.page.get_attribute("#b", "aria-busy"), "true")
        self.page.evaluate("s.destroy()")
        self.assertEqual(self.page.locator(".k-skeleton").count(), 0)
        self.assertIsNone(self.page.get_attribute("#b", "aria-busy"))

    def test_busy_false_leaves_page_alone(self):
        self.page.evaluate("kit.skeleton('#b', { busy: false })")
        self.assertIsNone(self.page.get_attribute("#b", "aria-busy"))

    def test_shimmer_runs_then_stops_under_reduced_motion(self):
        self.page.evaluate("kit.skeleton('#b')")
        name = "getComputedStyle(document.querySelector('.k-skeleton')).animationName"
        self.assertEqual(self.page.evaluate(name), "k-shimmer")
        self.page.emulate_media(reduced_motion="reduce")
        self.assertEqual(self.page.evaluate(name), "none")

    def test_colour_follows_tokens(self):
        self.page.evaluate("kit.skeleton('#b')")
        self.page.emulate_media(reduced_motion="reduce")
        self.page.evaluate("document.documentElement.style.setProperty('--k-skel-bg', 'rgb(1, 2, 3)')")
        self.page.evaluate(SETTLE)
        self.assertEqual(self.page.evaluate("getComputedStyle(document.querySelector('.k-skeleton')).backgroundColor"), "rgb(1, 2, 3)")

    def test_gallery_entry(self):
        html = (ROOT / "templates/wails/web/gallery.html").read_text(encoding="utf-8")
        self.assertIn('id="skeleton-demo"', html)


if __name__ == "__main__":
    unittest.main()
