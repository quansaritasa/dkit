"""A tooltip hiding must not strip the anchor name a menu gave the same button.

Keyboard: Tab to a data-tip button (the tip is scheduled), open its menu, focus moves into the menu. The button's
focusout hides the tip; v0.9.38 removed any anchor-name there, so the anchored menu fell to the top-left corner.

Run: cd tests && python3 -m unittest services.tooltip_anchor_test   (needs playwright)
"""
from kitpage import KitPage

SETUP = """async () => {
  const kit = await import('/kit/kit.js');
  const b = kit.btn('', null, 'Menu'); b.dataset.tip = 'More actions';
  b.style.cssText = 'position:fixed;left:400px;top:300px';
  document.body.replaceChildren(b);
}"""

OPEN = """async () => {
  const kit = await import('/kit/kit.js');
  const b = document.querySelector('button');
  kit.menu(b, [{ label: 'One', value: 1 }, { label: 'Two', value: 2 }]);
  await new Promise((r) => setTimeout(r, 20));
  document.querySelector('.k-menu').focus();
  await new Promise((r) => setTimeout(r, 20));
  const m = document.querySelector('.k-menu').getBoundingClientRect(), a = b.getBoundingClientRect();
  return { dx: Math.abs(m.left - a.left), dy: m.top - a.bottom, name: b.style.getPropertyValue('anchor-name') };
}"""


class TooltipKeepsMenuAnchor(KitPage):
    def test_menu_stays_under_its_button_after_focus_moves_in(self):
        self.page.evaluate(SETUP)
        self.page.keyboard.press("Tab")
        got = self.page.evaluate(OPEN)
        self.assertLess(got["dx"], 4, got)
        self.assertGreaterEqual(got["dy"], 0, got)
        self.assertLess(got["dy"], 20, got)
