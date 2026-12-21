"""Text controls keep at least 4px side padding in every skin, rendered (dense shrinks the space scale, so --k-s-1 alone is not enough).

Run: cd tests && python3 -m unittest side_pad_test   (needs playwright and Go)
"""
from ui_test import Server

SKINS = ("classic", "soft", "dense", "ink", "geo")
# Controls with a text label; icon-only shapes (square, circle, fab) have 0 padding by design and are left out.
SEL = ".k-btn.k-btn-link, .k-kbd, .k-badge, .k-chip, .k-status, .k-btn:not(.k-btn-square, .k-btn-circle, .k-btn-round, .k-fab)"
PADS = """sel => [...document.querySelectorAll(sel)].filter(e => e.getBoundingClientRect().width).map(e => {
  const cs = getComputedStyle(e);
  return [e.className, Math.min(parseFloat(cs.paddingLeft), parseFloat(cs.paddingRight))];
})"""


class SidePad(Server):
    def tearDown(self):
        pass  # each test opens and closes its own pages

    def test_text_controls_pad_4px(self):
        for skin in SKINS:
            page = self.browser.new_page(viewport={"width": 1280, "height": 900})
            try:
                page.goto(self.url.replace("/#", f"/gallery.html?skin={skin}#"))
                page.wait_for_selector("#demo-dtree")
                pads = page.evaluate(PADS, SEL)
            finally:
                page.close()
            self.assertTrue(any("k-btn-link" in c for c, _ in pads), "gallery has no .k-btn-link to measure")
            thin = [(c, p) for c, p in pads if p < 3.99]
            self.assertEqual(thin, [], f"{skin}: side padding under 4px")
