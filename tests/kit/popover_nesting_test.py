"""popover -> menu -> submenu ownership with real input: a press on the parent menu's head closes only the submenu, Escape then
closes only the parent menu, and the popover stays up throughout. Real mouse and keys, since native popover light dismiss
ignores synthetic events.

    python3 -m unittest discover -s tests -p "popover_nesting_test.py"
"""
from kitpage import KitPage

OPEN = """async () => {
  const kit = await import('/kit/kit.js');
  const anchor = kit.btn('', null, 'Pop'), inner = kit.btn('', null, 'Sub');
  document.body.replaceChildren(anchor);
  window.closePop = kit.popover(anchor, inner);
  await new Promise((r) => setTimeout(r, 10));
  window.mp = kit.menu(inner, [{ label: 'More', sub: [{ label: 'Leaf', value: 'leaf' }] }], { title: 'MenuHead' });
  await new Promise((r) => setTimeout(r, 10));
  document.querySelector('.k-menu:not([data-k-sub]) .k-menu-item').click();
  await new Promise((r) => setTimeout(r, 10));
}"""

UP = """() => [!!document.querySelector('.k-popover'), !!document.querySelector('.k-menu:not([data-k-sub])'), !!document.querySelector('.k-menu[data-k-sub]')]"""


class PopoverNesting(KitPage):
    def test_head_press_closes_only_the_submenu_and_escape_only_the_menu(self):
        self.page.evaluate(OPEN)
        self.assertEqual(self.page.evaluate(UP), [True, True, True])
        self.page.click(".k-menu:not([data-k-sub]) .k-menu-head")
        self.assertEqual(self.page.evaluate(UP), [True, True, False])
        self.page.keyboard.press("Escape")
        self.assertIsNone(self.page.evaluate("() => window.mp"))
        self.assertEqual(self.page.evaluate(UP), [True, False, False])
        self.page.evaluate("() => window.closePop()")

    def test_popover_from_inside_a_popover_nests(self):
        # A datepicker-style trigger inside a popover form: the child opens inside the parent, which stays open.
        self.page.evaluate("""async () => {
          const kit = await import('/kit/kit.js');
          const anchor = kit.btn('', null, 'Pop'), inner = kit.btn('', null, 'Inner');
          document.body.replaceChildren(anchor);
          kit.popover(anchor, inner);
          await new Promise((r) => setTimeout(r, 10));
          window.closeChild = kit.popover(inner, document.createTextNode('child'));
        }""")
        self.assertEqual(self.errors, [])
        self.assertEqual(self.page.evaluate("() => document.querySelectorAll('.k-popover').length"), 2)
        self.page.keyboard.press("Escape")
        self.assertEqual(self.page.evaluate("() => document.querySelectorAll('.k-popover').length"), 1, "Escape closes only the child")
