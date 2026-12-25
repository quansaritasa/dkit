"""kit.text: an app can replace every word the core controls show or read out.

Run: cd tests && python -m unittest text_test
"""
import unittest

from kitpage import KitPage


class Text(KitPage):
    def js(self, body):
        return self.page.evaluate("async () => { const kit = await import('/kit/kit.js'); " + body + " }")

    def test_words_reach_the_controls(self):
        got = self.js("""
          kit.text({ select: 'Chọn…', remove: 'Bỏ {name}', stars: '{n} trên {max}', next: 'Sau', clearAll: 'Xóa hết' });
          const chips = kit.combochip({ options: ['Huế'], value: ['Huế'] });
          return [kit.combobox().textContent, chips.querySelector('button').ariaLabel, kit.rating({ max: 3 }).querySelector('input').ariaLabel,
            kit.pagination({ pages: 2 }).lastElementChild.ariaLabel, kit.filter().textContent.includes('Xóa hết'),
            kit.combobox({ placeholder: 'City' }).textContent];""")
        self.assertEqual(got, ["Chọn…", "Bỏ Huế", "1 trên 3", "Sau", True, "City"])

    def test_labels_made_at_load_follow(self):
        self.js("kit.text({ shortcuts: 'Phím tắt', showShortcuts: 'Xem phím tắt', general: 'Chung', close: 'Đóng' }); kit.shortcuts.help();")
        said = self.page.locator("dialog").inner_text()
        for word in ("Phím tắt", "Xem phím tắt", "Đóng"):
            self.assertIn(word, said)
        self.assertEqual(self.page.locator(".k-shortcuts-group").first.text_content(), "Chung")

    def test_returns_every_word_and_refuses_unknown_ones(self):
        self.assertEqual(self.js("return kit.text().noMatch"), "No match")
        self.assertIn("nope", self.js("try { kit.text({ nope: 'x' }); } catch (e) { return e.message; }"))

    def test_types_list_every_word(self):
        import re
        from kitpage import WEB
        line = re.search(r"type TextKey = (.*);", (WEB / "kit.d.ts").read_text(encoding="utf-8")).group(1)
        self.assertEqual(sorted(re.findall(r'"(\w+)"', line)), sorted(self.js("return Object.keys(kit.text())")))


if __name__ == "__main__":
    unittest.main()
