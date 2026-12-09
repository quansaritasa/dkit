"""bounce: press dips, release springs back, no inline style left, disabled and detach respected.

Run: cd tests && python3 -m unittest bounce_test   (needs playwright; no Go needed)
"""
import unittest

from kitpage import KitPage

MOUNT = """async () => {
  window.kit = await import('/kit/kit.js');
  document.body.innerHTML = '<button id="a" class="k-btn">A</button><button id="d" class="k-btn" aria-disabled="true">D</button>';
  window.off = kit.bounce.attach(document, '.k-btn', { press: 20, release: 40 });
  window.n = (el) => el.getAnimations().filter((x) => !(x instanceof CSSTransition || x instanceof CSSAnimation)).length;
}"""


class Bounce(KitPage):
    def setUp(self):
        super().setUp()
        self.page.evaluate(MOUNT)

    def test_exported_on_kit(self):
        self.assertEqual(self.page.evaluate("Object.keys(kit.bounce).sort()"), ["attach", "play"])

    def test_press_dips_then_release_springs_and_clears(self):
        p = self.page
        p.hover("#a")
        p.mouse.down()
        self.assertGreater(p.evaluate("n(a)"), 0)  # dip running or held
        p.mouse.up()
        p.wait_for_function("n(a) === 0")
        self.assertEqual(p.evaluate("a.getAttribute('style')"), None)

    def test_disabled_does_not_bounce(self):
        p = self.page
        p.hover("#d")
        p.mouse.down()
        self.assertEqual(p.evaluate("n(d)"), 0)
        p.mouse.up()

    def test_detach_stops_it(self):
        p = self.page
        p.evaluate("off()")
        p.hover("#a")
        p.mouse.down()
        self.assertEqual(p.evaluate("n(a)"), 0)
        p.mouse.up()

    def test_play_springs_without_a_pointer(self):
        p = self.page
        p.evaluate("kit.bounce.play(a, { press: 20, release: 40 })")
        self.assertGreater(p.evaluate("n(a)"), 0)
        p.wait_for_function("n(a) === 0")


if __name__ == "__main__":
    unittest.main()
