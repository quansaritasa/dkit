"""Classic framed buttons rest with no outer shadow and no inner top line: either one hugging the 1px border smears it at 125-150% scaling.
Geo's plain button keeps the inner glow (intent buttons stay classic), and the Customize depth slider still lifts classic buttons.

Run: cd tests && python3 -m unittest btn_edge_test   (needs playwright)
"""
from kitpage import KitPage

BTNS = '<button id="d" class="k-btn">Default</button><button id="p" class="k-btn k-btn-primary">Primary</button>'
SHADOW = "s => getComputedStyle(document.querySelector(s)).boxShadow"


class BtnEdge(KitPage):
    def open(self, attrs=""):
        self.page.goto(self.url)
        self.page.evaluate("([h, a]) => { document.body.innerHTML = h; for (const [k, v] of a) document.documentElement.setAttribute(k, v); }", [BTNS, attrs])
        self.page.mouse.move(0, 0)

    def test_classic_has_no_rest_shadow(self):
        self.open([])
        for s in ("#d", "#p"):
            self.assertNotIn("inset", self.page.evaluate(SHADOW, s), s)
            self.assertTrue(all("0px 0px 0px" in p for p in self.page.evaluate(SHADOW, s).split("), ")), s)

    def test_geo_keeps_highlight(self):
        self.open([["data-skin", "geo"]])
        self.assertIn("inset", self.page.evaluate(SHADOW, "#d"))  # the plain button; intent buttons keep the classic look

    def test_depth_lifts_classic(self):
        self.open([["data-k-custom", "depth"], ["style", "--k-u-depth: 8px"]])
        self.assertIn("0px 0px 4px", self.page.evaluate(SHADOW, "#d"))
