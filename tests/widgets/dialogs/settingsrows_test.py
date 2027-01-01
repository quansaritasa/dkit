"""kit.settingsGroup / kit.settingsRow on the form system: k-group fieldset + k-field rows.

Run: cd tests && python3 -m unittest widgets.dialogs.settingsrows_test   (needs playwright; no Go needed)
"""
import unittest

from kitpage import KitPage

OPEN = """async () => {
  const kit = await import('/kit/kit.js');
  const { el } = kit;
  const legacy = el('section', { className: 'k-set-group', id: 'legacy' }, el('div', { className: 'k-h3', textContent: 'Old' }),
    el('div', { className: 'k-card k-set-card' }, el('div', { className: 'k-set-row' }, el('div', { className: 'k-set-text' }, el('div', { className: 'k-set-title', textContent: 'Old row' })))));
  kit.settings({ sections: [{ id: 'g', label: 'General', render: () => el('div', {},
    kit.settingsGroup('Replies', kit.settingsRow('Name', 'Shown to others', el('input', { className: 'k-input' })), kit.settingsRow('Style', null, kit.btn('sm', null, 'Edit'))),
    kit.settingsGroup('Build', el('div', { className: 'k-set-line', id: 'long' }, el('span', { textContent: 'Path' }), el('span', { textContent: 'x'.repeat(400) }))),
    legacy) }] });
}"""


class SettingsRows(KitPage):
    def setUp(self):
        super().setUp()
        self.page.evaluate(OPEN)
        self.page.wait_for_selector(".k-set-row")

    def test_markup_is_group_and_field(self):
        self.assertEqual(self.page.locator("fieldset.k-group.k-set-group > legend").first.text_content(), "Replies")
        self.assertEqual(self.page.locator(".k-group .k-field.k-set-row").count(), 2)
        self.assertEqual(self.page.locator(".k-set-row .k-field-hint.k-set-desc").count(), 1)
        self.assertEqual(self.page.locator("div.k-field-label.k-set-title").count(), 1)  # a button control gets no <label>

    def test_label_focuses_its_input(self):
        self.page.click("label.k-set-title")
        self.assertTrue(self.page.evaluate("document.activeElement.matches('.k-set-control input')"))

    def test_nowrap_line_does_not_widen_the_group(self):
        pane = self.page.eval_on_selector(".k-win-pane", "e => e.getBoundingClientRect().right")
        group = self.page.eval_on_selector("#long", "e => e.closest('fieldset').getBoundingClientRect().right")
        self.assertLessEqual(group, pane)

    def test_legacy_markup_keeps_its_layout(self):
        css = self.page.eval_on_selector("#legacy", "e => { const s = getComputedStyle(e); return [s.paddingLeft, s.rowGap] }")
        self.assertEqual(css[0], "0px")
        self.assertNotEqual(css[1], "0px")

    def test_search_matches_the_legend(self):
        self.page.fill(".k-win-search input", "replies")
        self.page.wait_for_timeout(200)
        titles = self.page.eval_on_selector_all(".k-set-title", "es => es.filter(e => e.checkVisibility()).map(e => e.textContent)")
        self.assertEqual(titles, ["Name", "Style"])

    def test_one_wide_control_leaves_titles_room(self):
        got = self.page.evaluate("""async () => {
          const kit = await import('/kit/kit.js');
          const sel = kit.el('select', { className: 'k-select' }, kit.el('option', { textContent: 'y'.repeat(300) }));
          const g = kit.settingsGroup('Wide', kit.settingsRow('Short', null, kit.el('input', { type: 'checkbox', className: 'k-switch' })), kit.settingsRow('Long', null, sel));
          g.style.width = '40rem';
          document.querySelector('.k-win-pane').append(g);
          await new Promise((r) => requestAnimationFrame(r));
          const t = g.querySelector('.k-set-title').getBoundingClientRect().width, w = g.getBoundingClientRect().width;
          return { ratio: t / w, overflow: g.scrollWidth - g.clientWidth };
        }""")
        self.assertGreater(got["ratio"], 0.35, got)
        self.assertLessEqual(got["overflow"], 1, got)


if __name__ == "__main__":
    unittest.main()
