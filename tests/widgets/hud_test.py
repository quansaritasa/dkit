"""HUD set (k-hud-*): static CSS rules, recolouring through --k-hud-c, kit.hudFrame, reduced motion.

Run: cd tests && python3 -m unittest hud_test   (needs playwright; no Go needed)
"""
import re
import unittest

from kitpage import WEB, KitPage

ROOT = WEB.parent
MARKUP = """() => {
  document.body.innerHTML = '<div id="host" style="--k-hud-c:#ff0000">' +
    '<div class="k-hud-panel" id="p" style="width:12rem;height:4rem"><svg class="k-hud-frame"></svg><span class="k-hud-tag" id="t">Geo</span></div>' +
    '<div class="k-hud-lead" id="l"></div>' +
    '<svg class="k-hud-link" id="k"><line class="k-hud-link-line" x1="0" y1="5" x2="50" y2="5"/><circle class="k-hud-link-dot" cx="0" cy="5" r="3"/></svg></div>';
  return import('/kit/kit.js').then(k => { window.kit = k; });
}"""
CS = "sel => getComputedStyle(document.querySelector(sel)).%s"


class HudStatic(unittest.TestCase):
    def test_css_rules(self):
        css = (WEB / "css/widgets/hud.css").read_text(encoding="utf-8")
        self.assertNotIn("border-radius", css)
        self.assertEqual([v for v in re.findall(r"[\d.]+px", css) if v not in ("1px", "2px")], [])
        self.assertLessEqual(len(css.splitlines()), 200)
        self.assertIn("css/widgets/hud.css", (WEB / "kit.css").read_text(encoding="utf-8"))

    def test_gallery_template(self):
        html = (ROOT / "templates/wails/web/gallery.html").read_text(encoding="utf-8")
        for c in ("k-hud-panel", "k-hud-tag", "k-hud-lead", "k-hud-link"):
            self.assertIn(c, html)


class Hud(KitPage):
    def setUp(self):
        super().setUp()
        self.page.evaluate(MARKUP)

    def get(self, sel, prop):
        return self.page.evaluate(CS % prop, sel)

    def test_panel_chamfer_not_rounded(self):
        self.assertNotEqual(self.get("#p", "clipPath"), "none")
        self.assertEqual(self.get("#p", "borderTopLeftRadius"), "0px")

    def test_recolour(self):
        self.assertEqual(self.get("#p", "color"), "rgb(255, 0, 0)")
        for sel in ("#t", "#l", "#k"):
            self.assertEqual(self.get(sel, "color"), "rgb(255, 0, 0)", sel)
        self.assertEqual(self.page.evaluate("getComputedStyle(document.querySelector('#t'), '::before').backgroundColor"), "rgb(255, 0, 0)")
        self.page.evaluate("document.getElementById('host').style.setProperty('--k-hud-c', '#0000ff')")
        self.assertEqual(self.get("#l", "color"), "rgb(0, 0, 255)")

    def test_frame_draws_and_resizes(self):
        self.page.evaluate("window.h = kit.hudFrame(document.getElementById('p'))")
        self.assertEqual(self.page.locator("#p .k-hud-edge").count(), 1)
        self.assertEqual(self.page.locator("#p .k-hud-frame circle").count(), 2)
        before = self.page.get_attribute("#p .k-hud-edge", "points")
        self.page.evaluate("document.getElementById('p').style.width = '20rem'")
        self.page.wait_for_function("p => document.querySelector('#p .k-hud-edge').getAttribute('points') !== p", arg=before)
        self.page.evaluate("h.destroy()")
        self.assertEqual(self.page.locator("#p .k-hud-edge").count(), 0)

    def test_reduced_motion(self):
        self.assertNotEqual(self.page.evaluate("getComputedStyle(document.querySelector('#t'), '::before').animationName"), "none")
        self.page.emulate_media(reduced_motion="reduce")
        self.assertEqual(self.page.evaluate("getComputedStyle(document.querySelector('#t'), '::before').animationName"), "none")
        self.assertEqual(self.get("#k .k-hud-link-line", "animationName"), "none")
        self.assertEqual(self.get("#k .k-hud-link-dot", "animationName"), "none")


if __name__ == "__main__":
    unittest.main()
