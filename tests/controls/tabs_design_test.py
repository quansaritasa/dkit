"""Tab designs (cards, folder, soft) and the border highlight (edge, edge-left, ring) that goes on any of them, in every skin.

Run: cd tests && python3 -m unittest tabs_design_test   (needs playwright)
"""
from kitpage import KitPage

DESIGNS = ("", "k-tabs-pills", "k-tabs-boxed", "k-tabs-cards", "k-tabs-folder", "k-tabs-soft")
SIDES = {"k-tabs-edge": "Top", "k-tabs-edge-left": "Left", "k-tabs-ring": "Right"}
SKINS = ("", "dense", "geo", "ink", "soft", "wire", "terra", "arcade", "league", "pixel")
LINE = """side => [...document.querySelectorAll('.k-tab')].map((t) => {
    const c = getComputedStyle(t, '::after');
    return { on: c.display !== 'none' && c.opacity === '1' && parseFloat(c.width) > 10 && parseFloat(c.height) > 10 && parseFloat(c['border' + side + 'Width']) >= 1, color: c['border' + side + 'Color'] };
})"""


class TabsDesign(KitPage):
    def open(self, cls, skin="", style=""):
        self.page.evaluate("""([cls, skin, style]) => {
            document.documentElement.dataset.skin = skin;
            document.body.innerHTML = `<style>*, *::after { transition: none !important; animation: none !important }</style>
              <div class="k-tabs ${cls}" style="${style}" role="tablist"><button class="k-tab" role="tab" aria-selected="false">One</button><button class="k-tab" role="tab" aria-selected="true">Two</button></div>`;
        }""", [cls, skin, style])

    def test_highlight_marks_only_the_current_tab(self):
        for skin in SKINS:
            for design in DESIGNS:
                for mark, side in SIDES.items():
                    with self.subTest(skin=skin, design=design, mark=mark):
                        self.open(f"{design} {mark}", skin)
                        self.assertEqual([t["on"] for t in self.page.evaluate(LINE, side)], [False, True])

    def test_highlight_does_not_resize_the_tab(self):
        size = "() => { const r = document.querySelector('[aria-selected=true]').getBoundingClientRect(); return [r.width, r.height] }"
        self.open("")
        self.page.evaluate("async () => { await Promise.all([...document.fonts].map((f) => f.load())) }")  # a late font swap would change the sizes
        for design in DESIGNS:
            self.open(design)
            plain = self.page.evaluate(size)
            for mark in SIDES:
                self.open(f"{design} {mark}")
                self.assertEqual(self.page.evaluate(size), plain, (design, mark))

    def test_colour_override_wins_in_every_skin(self):
        for skin in SKINS:
            self.open("k-tabs-cards k-tabs-edge", skin, "--k-tab-c: rgb(1, 2, 3)")
            self.assertEqual(self.page.evaluate(LINE, "Top")[1]["color"], "rgb(1, 2, 3)", skin)
