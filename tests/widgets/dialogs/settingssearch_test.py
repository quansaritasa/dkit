"""kit.settings search box: filters rows across every section, folds accents, Esc clears then closes.

Run: cd tests && python3 -m unittest settingssearch_test   (needs playwright; no Go needed)
"""
import unittest

from kitpage import KitPage

OPEN = """async () => {
  const kit = await import('/kit/kit.js');
  const row = (t, d) => kit.settingsRow(t, d, document.createElement('input'));
  kit.settings({ sections: [
    { id: 'gen', label: 'General', render: () => kit.settingsGroup('Replies', row('Reply style', 'How it answers'), row('Task order', 'Sidebar order')) },
    { id: 'snd', label: 'Sound', render: () => kit.settingsGroup('Voice', row('Chime', 'Plays a sound'), row('Tiếng Việt', 'Chế độ đọc')) },
    { id: 'raw', label: 'About', render: () => { const p = document.createElement('p'); p.textContent = 'Version 1.2'; return p; } },
  ] });
}"""


class SettingsSearch(KitPage):
    def setUp(self):
        super().setUp()
        self.page.evaluate(OPEN)
        self.page.wait_for_selector(".k-win-search input")

    def type(self, text):
        self.page.fill(".k-win-search input", text)
        self.page.wait_for_timeout(200)

    def visible(self, sel):
        return self.page.eval_on_selector_all(sel, "es => es.filter(e => e.checkVisibility()).map(e => e.textContent.trim())")

    def test_filters_rows_across_sections(self):
        self.type("order")
        self.assertEqual(self.visible(".k-set-title"), ["Task order"])
        self.assertEqual(self.visible(".k-sidenav-item"), ["General"])
        self.type("sound chime")  # section label + row title
        self.assertEqual(self.visible(".k-set-title"), ["Chime"])
        self.type("version")  # a section with no settings rows
        self.assertEqual(self.visible(".k-set-hit h2"), ["About"])

    def test_accents_and_empty(self):
        self.type("che do")
        self.assertEqual(self.visible(".k-set-title"), ["Tiếng Việt"])
        self.type("zzz")
        self.assertTrue(self.page.locator(".k-set-none").is_visible())

    def test_clear_restores_and_esc(self):
        self.type("chime")
        self.page.press(".k-win-search input", "Escape")
        self.page.wait_for_timeout(200)
        self.assertEqual(self.page.locator(".k-win").count(), 1)  # first Esc only clears
        self.assertEqual(self.visible(".k-win-nav [aria-current=page]"), ["General"])
        self.page.press(".k-win-search input", "Escape")
        self.assertEqual(self.page.locator(".k-win").count(), 0)

    def test_open_button(self):
        self.type("chime")
        self.page.click(".k-set-hit:not([hidden]) .k-set-hit-head button")
        self.assertEqual(self.visible(".k-win-nav [aria-current=page]"), ["Sound"])
        self.assertEqual(self.page.input_value(".k-win-search input"), "")


if __name__ == "__main__":
    unittest.main()
