"""win/settings: Esc closes the window even when a hidden .k-menu or .k-popover stays in the page; an open one takes Esc first.

Run: cd tests && python3 -m unittest winesc_test   (needs playwright; no Go needed)
"""
import unittest

from kitpage import KitPage

OPEN = """async (shown) => {
  const kit = await import('/kit/kit.js');
  document.body.insertAdjacentHTML('beforeend', `<div class="k-menu" ${shown ? '' : 'hidden'}>m</div><div class="k-popover" hidden>p</div>`);
  kit.settings({ title: 'S', sections: [{ id: 'a', label: 'A', render: () => 'x' }] });
}"""


class WinEsc(KitPage):
    def test_hidden_menu_does_not_block_esc(self):
        self.page.evaluate(OPEN, False)
        self.page.locator(".k-win").wait_for()
        self.page.keyboard.press("Escape")
        self.assertEqual(self.page.locator(".k-win").count(), 0)

    def test_open_menu_takes_esc(self):
        self.page.evaluate(OPEN, True)
        self.page.locator(".k-win").wait_for()
        self.page.keyboard.press("Escape")
        self.assertEqual(self.page.locator(".k-win").count(), 1)


if __name__ == "__main__":
    unittest.main()
