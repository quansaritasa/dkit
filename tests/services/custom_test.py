"""kit.custom (css/custom.css): user overrides win over every skin and theme, persist, and reset cleanly.

Run: cd tests && python3 -m unittest custom_test   (needs playwright)
"""
import unittest

from kitpage import KitPage

SET = "v => import('/kit/kit.js').then(k => k.custom.set(v))"
READ = """() => { const h = document.documentElement, s = getComputedStyle(h);
  return { attr: h.dataset.kCustom || '', accent: s.getPropertyValue('--k-accent').trim(), geo: s.getPropertyValue('--k-geo-c').trim(),
           bw: getComputedStyle(document.querySelector('.k-btn')).borderTopWidth, head: getComputedStyle(document.querySelector('.k-h2')).color } }"""


class Custom(KitPage):
    def setUp(self):
        super().setUp()
        self.page.evaluate("() => { localStorage.removeItem('kit-custom'); document.body.innerHTML = '<h2 class=\"k-h2\">T</h2><button class=\"k-btn\">B</button>' }")

    def test_beats_every_skin(self):
        for skin in ("", "geo", "soft", "dense", "ink", "wire", "terra", "arcade", "league", "pixel"):
            with self.subTest(skin=skin or "classic"):
                self.page.evaluate("s => s ? document.documentElement.dataset.skin = s : delete document.documentElement.dataset.skin", skin)
                self.page.evaluate(SET, {"accent": "#e11d48", "bw": 3, "head": "#7c2d12"})
                got = self.page.evaluate(READ)
                self.assertEqual(got["accent"], "#e11d48")
                self.assertEqual(got["geo"], "#e11d48")
                self.assertEqual(got["bw"], "3px")
                self.assertEqual(got["head"], "rgb(124, 45, 18)")

    def test_depth_reaches_panels_popups_buttons(self):
        # every framed surface and sunken well follows the depth slider in every skin; geo's chamfered ones grow their inner glow
        self.page.evaluate("""() => document.body.innerHTML = '<div class="k-card">c</div><ul class="k-list"><li>l</li></ul><div class="k-accordion">a</div>'
          + '<ol class="k-tasks"></ol><aside class="k-sidebar"></aside><div class="k-table-wrap"></div><div class="k-popover">p</div><div class="k-toast">t</div>'
          + '<div class="k-menu">m</div><div class="k-dialog" style="display:block">d</div><div class="k-win">w</div><div class="k-drawer">dp</div><div class="k-chart-tip">ct</div>'
          + '<button class="k-btn k-btn-primary">B</button><button class="k-btn">C</button><input class="k-input"><pre class="k-log">x</pre><div class="k-reply-head">h</div>'
          + '<div class="k-card k-stat">s</div><div class="k-card" id="chartcard"><div class="k-chart"></div></div><style>*{transition:none!important}</style>'""")  # read end values, not mid-transition
        sels = [".k-card", ".k-list", ".k-accordion", ".k-tasks", ".k-sidebar", ".k-table-wrap", ".k-popover", ".k-toast", ".k-menu", ".k-dialog", ".k-win", ".k-drawer", ".k-chart-tip", ".k-btn.k-btn-primary", ".k-btn:not(.k-btn-primary)",
                ".k-input", ".k-log", ".k-reply-head", ".k-stat", "#chartcard"]
        read = "sels => sels.map(s => getComputedStyle(document.querySelector(s)).boxShadow)"
        for skin in ("", "geo", "soft", "dense", "ink", "wire", "terra", "arcade", "league", "pixel"):
            self.page.evaluate("s => s ? document.documentElement.dataset.skin = s : delete document.documentElement.dataset.skin", skin)
            self.page.evaluate(SET, {"depth": 0})
            flat = self.page.evaluate(read, sels)
            self.page.evaluate(SET, {"depth": 8})
            deep = self.page.evaluate(read, sels)
            for s, a, b in zip(sels, flat, deep):
                if (skin == "ink" and s.startswith(".k-btn")):  # ink buttons keep the pen offset they press onto
                    continue
                with self.subTest(skin=skin or "classic", sel=s):
                    self.assertNotEqual(a, b)
            self.page.evaluate(SET, {"depth": None})

    def test_table_colours_beat_every_skin(self):
        # header, row, stripe and selection colours reach k-table and k-vtable in every skin; hover and selected share the token path
        self.page.evaluate("""() => document.body.innerHTML = '<table class="k-table k-table-striped"><thead><tr><th>H</th></tr></thead><tbody><tr><td>a</td></tr>'
          + '<tr aria-selected="true"><td>b</td></tr></tbody></table><div class="k-vtable"><div class="k-vtable-row" aria-selected="true">r</div></div><style>*{transition:none!important}</style>'""")
        cols = {"thtext": "#7c2d12", "thbg": "#fef3c7", "rowtext": "#1e3a8a", "rowbg": "#f0fdf4", "altbg": "#fce7f3", "seltext": "#581c87", "selbg": "#ccfbf1"}
        read = """() => { const c = (s, p) => getComputedStyle(document.querySelector(s))[p];
          return [c('th', 'color'), c('th', 'backgroundColor'), c('tr:first-child td', 'color'), c('tr:first-child td', 'backgroundColor'),
                  c('tr:nth-child(2) td', 'backgroundColor'), c('tr:nth-child(2) td', 'color'), c('.k-vtable-row', 'backgroundColor')] }"""
        rgb = lambda h: f"rgb({int(h[1:3], 16)}, {int(h[3:5], 16)}, {int(h[5:], 16)})"
        want = [rgb(cols[k]) for k in ("thtext", "thbg", "rowtext", "rowbg", "selbg", "seltext", "selbg")]
        for skin in ("", "geo", "soft", "dense", "ink", "wire", "terra", "arcade", "league", "pixel"):
            with self.subTest(skin=skin or "classic"):
                self.page.evaluate("s => s ? document.documentElement.dataset.skin = s : delete document.documentElement.dataset.skin", skin)
                self.page.evaluate(SET, {**cols, "head": "#000000"})  # thtext wins over the heading colour
                self.assertEqual(self.page.evaluate(read), want)
                self.page.evaluate(SET, {"selbg": None})
                self.page.evaluate("() => document.querySelector('tr[aria-selected]').removeAttribute('aria-selected')")
                self.assertEqual(self.page.evaluate("() => getComputedStyle(document.querySelector('tr:nth-child(2) td')).backgroundColor"), rgb(cols["altbg"]))
                self.page.evaluate("() => document.querySelector('tr:nth-child(2)').setAttribute('aria-selected', 'true')")

    def test_saved_and_reset(self):
        self.page.evaluate(SET, {"accent": "#16a34a", "depth": 2, "bogus": 1})
        self.assertEqual(self.page.evaluate("JSON.parse(localStorage.getItem('kit-custom'))"), {"accent": "#16a34a", "depth": 2})
        self.assertIn("--k-u-depth: 2px;", self.page.evaluate("() => import('/kit/kit.js').then(k => k.custom.css())"))
        self.page.evaluate(SET, {"accent": None})
        self.assertEqual(self.page.evaluate(READ)["attr"], "depth")
        self.page.evaluate("() => import('/kit/kit.js').then(k => k.custom.reset())")
        self.assertEqual(self.page.evaluate("[document.documentElement.dataset.kCustom ?? '', document.documentElement.style.cssText, localStorage.getItem('kit-custom')]"), ["", "", None])


if __name__ == "__main__":
    unittest.main()
