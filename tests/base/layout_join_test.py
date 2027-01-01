"""k-join / k-input-group: outer corners round with --k-r, inner ones square, and --k-join-r on the group overrides the rounding.

Run: cd tests && python3 -m unittest base.layout_join_test   (needs playwright)
"""
from kitpage import KitPage

RADII = """(r) => {
  document.body.innerHTML = '<div class="k-join"><button class="k-btn">A</button><button class="k-btn">B</button></div>';
  const j = document.querySelector('.k-join'); if (r !== null) j.style.setProperty('--k-join-r', r);
  const [a, b] = j.children, cs = (e) => getComputedStyle(e);
  return [parseFloat(cs(a).borderStartStartRadius), parseFloat(cs(a).borderStartEndRadius), parseFloat(cs(b).borderStartEndRadius)];
}"""


class Join(KitPage):
    def test_outer_round_inner_square(self):
        outer, inner, last = self.page.evaluate(RADII, None)
        self.assertGreater(outer, 0)
        self.assertEqual(inner, 0)
        self.assertGreater(last, 0)

    def test_join_radius_token_overrides(self):
        self.assertEqual(self.page.evaluate(RADII, "0px"), [0, 0, 0])
        self.assertEqual(self.page.evaluate(RADII, "12px"), [12, 0, 12])
