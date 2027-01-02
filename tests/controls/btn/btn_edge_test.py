"""Classic framed buttons rest with no outer shadow and no inner top line: either one hugging the 1px border smears it at 125-150% scaling.
Geo's plain button keeps the inner glow (intent buttons stay classic), and the Customize depth slider still lifts classic buttons.

Run: cd tests && python3 -m unittest btn_edge_test   (needs playwright)
"""
from kitpage import KitPage
from skincss import skins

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

    def test_geo_flat_hover_matches_plain(self):
        """Geo's flat button has no frame at rest and takes the plain button's hover look, in both themes."""
        look = """s => { const e = document.querySelector(s); e.getAnimations().forEach(a => a.finish());
          const c = getComputedStyle(e); return [c.borderTopColor, c.borderTopWidth, c.backgroundColor, c.boxShadow, c.color, c.clipPath]; }"""
        for theme in ("light", "dark"):
            with self.subTest(theme=theme):
                self.open([["data-skin", "geo"], ["data-theme", theme]])
                self.page.evaluate("document.body.insertAdjacentHTML('beforeend', '<button id=\"f\" class=\"k-btn k-btn-flat\">Flat</button>')")
                self.assertEqual(self.page.evaluate(look, "#f")[0], "rgba(0, 0, 0, 0)")
                self.page.hover("#d")
                plain = self.page.evaluate(look, "#d")
                self.page.hover("#f")
                self.assertEqual(self.page.evaluate(look, "#f"), plain)

    def test_opted_out_skins_draw_no_hover_halo(self):
        """Skins that set --k-fx-hover-ring keep their own hover look: no kit halo (1px edge plus 6px glow) stacks on it."""
        for skin in sorted(n for n, fs in skins().items() if any("--k-fx-hover-ring:" in f.read_text(encoding="utf-8") for f in fs)):
            self.open([["data-skin", skin]])
            for style in ("k-btn-outline", "k-btn-primary"):
                with self.subTest(skin=skin, style=style):
                    self.page.evaluate("c => { document.querySelector('#d').className = 'k-btn ' + c; }", style)
                    self.page.hover("#d")
                    self.page.evaluate("document.querySelector('#d').getAnimations().forEach(a => a.finish())")
                    self.assertNotIn("0px 0px 6px 1px", self.page.evaluate(SHADOW, "#d"))

    def test_geo_hover_has_no_outer_ring(self):
        """The chamfer clip cut the outer ring to slivers at the top right and bottom left, so geo draws none."""
        self.open([["data-skin", "geo"]])
        for style in ("k-btn-outline", "k-btn-soft", "k-btn-primary", "k-btn-outline k-btn-danger", "k-btn-soft k-btn-danger"):
            with self.subTest(style=style):
                self.page.evaluate("c => { document.querySelector('#d').className = 'k-btn ' + c; }", style)
                self.page.hover("#d")
                self.page.evaluate("document.querySelector('#d').getAnimations().forEach(a => a.finish())")
                for part in self.page.evaluate(SHADOW, "#d").split("px, "):
                    self.assertTrue("inset" in part or "0px 0px 0px 0" in part, part)
