"""k-font-select: each menu row draws in its option's font, a long list gets a search box, and a pick sets the control's font.

Run: cd tests && python3 -m unittest controls.menu.font_select_test   (needs playwright; no Go needed)
"""
from kitpage import KitPage

SETUP = """async (n) => {
  await import('/kit/kit.js');
  const s = document.createElement('select');
  s.className = 'k-select k-font-select';
  s.add(new Option('Default', ''));
  for (let i = 0; i < n; i++) { const o = new Option(i ? 'Courier ' + i : 'Courier', i ? 'c' + i : 'Courier'); o.style.fontFamily = '"Courier New", monospace'; s.add(o); }
  document.body.replaceChildren(s);
}"""

ROWS = """() => [...document.querySelectorAll('.k-menu-item .k-truncate')].map((e) => getComputedStyle(e).fontFamily)"""


class FontSelect(KitPage):
    def open(self, n):
        self.page.goto(self.url)
        self.page.evaluate(SETUP, n)
        self.page.click("select")
        self.page.wait_for_selector(".k-menu")

    def test_rows_draw_in_their_font_and_a_pick_sets_the_control(self):
        self.open(2)
        fonts = self.page.evaluate(ROWS)
        self.assertNotIn("Courier", fonts[0])
        self.assertTrue(all("Courier New" in f for f in fonts[1:]), fonts)
        self.assertEqual(self.page.locator(".k-menu-search").count(), 0)
        self.page.click(".k-menu-item:has-text('Courier')")
        got = self.page.evaluate("() => { const s = document.querySelector('select'); return [s.value, s.style.fontFamily]; }")
        self.assertEqual(got[0], "Courier")
        self.assertIn("Courier New", got[1])

    def test_a_long_list_gets_a_search_box(self):
        self.open(9)
        self.assertEqual(self.page.locator(".k-menu-search").count(), 1)

    def test_a_plain_select_keeps_one_font(self):
        self.page.goto(self.url)
        self.page.evaluate(SETUP, 2)
        self.page.evaluate("() => document.querySelector('select').classList.remove('k-font-select')")
        self.page.click("select")
        self.page.wait_for_selector(".k-menu")
        fonts = self.page.evaluate(ROWS)
        self.assertEqual(len(set(fonts)), 1, fonts)

    def test_the_active_row_shows_sample_text_beside_the_menu(self):
        self.open(2)
        self.page.hover(".k-menu-item:has-text('Courier 1')")
        got = self.page.evaluate("""() => {
          const p = document.querySelector('.k-menu-preview'), m = document.querySelector('.k-menu').getBoundingClientRect(), r = p.getBoundingClientRect();
          return { name: p.querySelector('.k-menu-preview-name').textContent, text: p.querySelector('.k-menu-preview-text').textContent,
                   font: getComputedStyle(p).fontFamily, hidden: p.hidden, beside: r.left >= m.right || r.right <= m.left };
        }""")
        self.assertEqual(got["name"], "Courier 1")
        self.assertIn("quick brown fox", got["text"])
        self.assertIn("Courier New", got["font"])
        self.assertFalse(got["hidden"])
        self.assertTrue(got["beside"], got)
        self.page.hover(".k-menu-item:has-text('Default')")
        self.assertTrue(self.page.evaluate("() => document.querySelector('.k-menu-preview').hidden"))
        self.page.keyboard.press("Escape")
        self.assertEqual(self.page.locator(".k-menu-preview").count(), 0)
