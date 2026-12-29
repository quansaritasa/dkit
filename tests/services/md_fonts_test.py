"""Rendered markdown uses the kit's bundled fonts on every OS.

Run: cd tests && python3 -m unittest md_fonts_test   (needs playwright; no Go needed)
"""
from kitpage import KitPage

MEASURE = """async ([os, theme]) => {
  document.documentElement.dataset.os = os;
  for (const f of ['md-editor.css', `themes/${theme}.css`, 'base.css']) await new Promise((done) => {
    const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = '/kit/md/' + f; l.onload = done; document.head.append(l); });
  document.body.innerHTML = '<div class="k-chat-bot"><div class="md-view md-editor"><ul><li>Run <code>go</code> now</li></ul><pre><code>x</code></pre></div></div>';
  const loaded = [...await document.fonts.load('1em k-inter'), ...await document.fonts.load('1em k-jetbrains-mono')].map((f) => f.status);
  const li = document.querySelector('li'), chip = li.querySelector('code');
  const first = (e) => getComputedStyle(e).fontFamily.split(',')[0].replaceAll('"', '');
  return { loaded, text: first(li), code: first(chip), block: first(document.querySelector('pre code')) };
}"""


class MdFonts(KitPage):
    def measure(self, os, theme):
        self.page.goto(self.url)
        return self.page.evaluate(MEASURE, [os, theme])

    def test_same_fonts_on_every_os(self):
        for os in ("win", "mac", "linux"):
            for theme in ("modern", "book", "claude"):
                with self.subTest(os=os, theme=theme):
                    got = self.measure(os, theme)
                    self.assertEqual(got["loaded"], ["loaded", "loaded"])
                    self.assertEqual((got["text"], got["code"], got["block"]), ("k-inter", "k-jetbrains-mono", "k-jetbrains-mono"))

    def test_themes_with_their_own_text_font_keep_it(self):
        for theme in ("editorial", "eink", "block"):
            with self.subTest(theme=theme):
                got = self.measure("win", theme)
                self.assertNotEqual(got["text"], "k-inter")
                self.assertEqual(got["code"], "k-jetbrains-mono")
        self.assertEqual(self.measure("win", "terminal")["text"], "k-jetbrains-mono")
