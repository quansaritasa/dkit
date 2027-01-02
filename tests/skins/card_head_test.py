"""Card head band: k-card-head fills with the table header tint in every skin, rounds with the card, and takes overrides.

Run: cd tests && python3 -m unittest card_head_test   (needs playwright)
"""
from kitpage import KitPage

SKINS = ("classic", "geo", "soft", "dense", "ink", "wire", "terra", "arcade", "league", "pixel")
MARKUP = """<section class="k-card"><div class="k-card-head"><h2 class="k-card-title">Profile</h2></div><div class="k-card-body">Body</div></section>
<div class="k-table-wrap"><table class="k-table"><thead><tr><th>H</th></tr></thead><tbody><tr><td>1</td></tr></tbody></table></div>"""

READ = """() => { const g = (s) => getComputedStyle(document.querySelector(s));
  const head = g('.k-card-head'), card = g('.k-card'), th = g('.k-table th');
  return { head: head.backgroundColor, card: card.backgroundColor, th: th.backgroundColor, radius: head.borderTopLeftRadius,
           bottom: head.borderBottomLeftRadius, cardRadius: card.borderTopLeftRadius, ink: g('.k-card-title').color, thc: th.color,
           band: (() => { const p = document.createElement('i'); p.style.color = 'var(--k-thead-c)'; document.body.append(p); const c = getComputedStyle(p).color; p.remove(); return getComputedStyle(document.documentElement).getPropertyValue('--k-thead-c').trim() ? c : ''; })() }; }"""


class CardHead(KitPage):
    def show(self, skin, extra=""):
        self.page.evaluate("([s, m]) => { s === 'classic' ? delete document.documentElement.dataset.skin : document.documentElement.dataset.skin = s; document.body.innerHTML = m }",
                           [skin, extra + MARKUP])
        return self.page.evaluate(READ)

    def test_band_matches_table_header_in_every_skin(self):
        for skin in SKINS:
            with self.subTest(skin=skin):
                r = self.show(skin)
                self.assertEqual(r["head"], r["th"])
                self.assertNotEqual(r["head"], r["card"])
                self.assertEqual(r["bottom"], "0px")
                self.assertEqual(r["radius"] == "0px", r["cardRadius"] == "0px")
                if r["band"]:  # a skin that sets --k-thead-c writes table and card head text in it
                    self.assertEqual((r["thc"], r["ink"]), (r["band"], r["band"]))

    def test_overrides(self):
        r = self.show("classic", "<style>:root { --k-card-head-bg: rgb(1, 2, 3); --k-card-head-ink: rgb(4, 5, 6) }</style>")
        self.assertEqual(r["head"], "rgb(1, 2, 3)")
        self.assertEqual(r["ink"], "rgb(4, 5, 6)")

    def test_head_text_class(self):
        rows = '<fieldset class="k-group"><legend class="k-head-text">N</legend></fieldset><fieldset class="k-group"><legend>M</legend></fieldset><b class="k-head-text">Ada</b>'
        read = """() => [...document.querySelectorAll('legend, b')].map(e => getComputedStyle(e).color)"""
        for skin in SKINS:
            with self.subTest(skin=skin):
                self.show(skin, rows)
                head, plain, name = self.page.evaluate(read)
                self.assertEqual(head, name)
                if skin != "geo":  # legends wear --k-head-ink by default (98142f9); geo keeps its own legend ink unless k-head-text
                    self.assertEqual(head, plain)
                else:
                    self.assertNotEqual(head, plain)
        self.show("classic", "<style>:root { --k-head-ink: rgb(7, 8, 9) }</style>" + rows)
        head, plain, name = self.page.evaluate(read)
        self.assertEqual((head, name), ("rgb(7, 8, 9)", "rgb(7, 8, 9)"))
        self.assertEqual(self.page.evaluate("getComputedStyle(document.querySelector('.k-card-title')).color"), "rgb(7, 8, 9)")
