"""drawer: four sides, setSide, resize grip (drag, keys, reset) and onresize.

Run: cd tests && python3 -m unittest drawer_test   (needs playwright; no Go needed)
"""
import unittest

from kitpage import KitPage

MOUNT = """async () => {
  window.kit = await import('/kit/kit.js');
  window.sizes = [];
  window.open = (o) => { window.d = kit.drawer({ title: 'T', body: 'x', ...o }); return new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))); };
  window.box = () => { const r = d.el.getBoundingClientRect(); return { l: r.left, r: r.right, t: r.top, b: r.bottom, w: r.width, h: r.height }; };
}"""


class Drawer(KitPage):
    def setUp(self):
        super().setUp()
        self.page.evaluate(MOUNT)

    def test_each_side_hugs_its_edge(self):
        p = self.page
        vw, vh = p.evaluate("[innerWidth, innerHeight]")
        for side, key, want in [("left", "l", 0), ("right", "r", vw), ("top", "t", 0), ("bottom", "b", vh)]:
            p.evaluate(f"open({{ side: '{side}' }})")
            p.wait_for_timeout(350)
            self.assertAlmostEqual(p.evaluate(f"box().{key}"), want, delta=1, msg=side)
            p.evaluate("d.close()")
            p.wait_for_timeout(300)

    def test_top_bottom_span_full_width(self):
        p = self.page
        p.evaluate("open({ side: 'bottom', height: '10rem' })")
        p.wait_for_timeout(350)
        self.assertAlmostEqual(p.evaluate("box().w"), p.evaluate("innerWidth"), delta=1)
        self.assertAlmostEqual(p.evaluate("box().h"), 10 * p.evaluate("parseFloat(getComputedStyle(document.documentElement).fontSize)"), delta=1)

    def test_set_side_moves_an_open_drawer(self):
        p = self.page
        p.evaluate("open({ side: 'right' })")
        p.wait_for_timeout(350)
        p.evaluate("d.setSide('top')")
        p.wait_for_timeout(350)
        self.assertAlmostEqual(p.evaluate("box().t"), 0, delta=1)
        self.assertTrue(p.evaluate("d.el.classList.contains('k-drawer-top') && !d.el.classList.contains('k-drawer-right')"))

    def test_accessible_name_with_and_without_title(self):
        p = self.page
        p.evaluate("open({})")
        self.assertEqual(p.evaluate("document.getElementById(d.el.getAttribute('aria-labelledby')).textContent"), "T")
        for o in ("{ title: '' }", "{ title: '', chrome: { head: false } }"):
            p.evaluate(f"open({o})")
            self.assertEqual(p.evaluate("[d.el.getAttribute('aria-label'), d.el.hasAttribute('aria-labelledby')]"), ["Drawer", False], o)

    def test_no_grip_unless_asked(self):
        self.page.evaluate("open({ side: 'right' })")
        self.assertEqual(self.page.locator(".k-drawer-grip").count(), 0)

    def test_grip_keys_resize_and_report(self):
        p = self.page
        p.evaluate("open({ side: 'right', width: '30rem', resize: true, onresize: (r, s) => sizes.push([Math.round(r), s]) })")
        p.wait_for_timeout(350)
        p.focus(".k-drawer-grip")
        p.keyboard.press("ArrowLeft")  # right drawer grows leftwards
        self.assertEqual(p.evaluate("sizes"), [[31, "right"]])
        p.keyboard.press("ArrowRight")
        self.assertEqual(p.evaluate("sizes.at(-1)"), [30, "right"])

    def test_grip_drag_on_bottom_sets_height_and_dblclick_resets(self):
        p = self.page
        p.evaluate("open({ side: 'bottom', height: '20rem', resize: true, onresize: (r) => sizes.push(r) })")
        p.wait_for_timeout(350)
        top = p.evaluate("box().t")
        g = p.locator(".k-drawer-grip").bounding_box()
        p.mouse.move(g["x"] + g["width"] / 2, g["y"] + g["height"] / 2)
        p.mouse.down()
        p.mouse.move(g["x"] + g["width"] / 2, g["y"] + g["height"] / 2 - 100)
        p.mouse.up()
        self.assertAlmostEqual(p.evaluate("box().t"), top - 100, delta=6)  # the pointer grabbed the grip centre, a few px inside the edge
        self.assertEqual(len(p.evaluate("sizes")), 1)
        p.locator(".k-drawer-grip").dblclick()
        self.assertEqual(p.evaluate("d.el.style.getPropertyValue('--k-drawer-h')"), "")


if __name__ == "__main__":
    unittest.main()
