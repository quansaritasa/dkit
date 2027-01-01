"""An anchored menu or popover closes when its anchor leaves the page (re-rendered while open), instead of falling to the corner.

Run: cd tests && python3 -m unittest controls.float_anchor_test   (needs playwright)
"""
from kitpage import KitPage

RUN = """async (kind) => {
  const kit = await import('/kit/kit.js');
  const b = kit.btn('', null, 'Open'); document.body.replaceChildren(b);
  if (kind === 'menu') window.res = kit.menu(b, [{ label: 'One', value: 1 }]);
  else kit.popover(b, document.createTextNode('pop'));
  await new Promise((r) => setTimeout(r, 30));
  const sel = kind === 'menu' ? '.k-menu' : '.k-popover';
  const anchored = !!document.querySelector(sel)?.dataset.anchor;
  b.replaceWith(kit.btn('', null, 'Open'));
  await new Promise((r) => setTimeout(r, 100));
  return { anchored, open: !!document.querySelector(sel) };
}"""


class AnchorGone(KitPage):
    def test_menu_closes(self):
        got = self.page.evaluate(RUN, "menu")
        self.assertTrue(got["anchored"], "browser lacks anchor positioning: test proves nothing")
        self.assertFalse(got["open"])

    def test_popover_closes(self):
        self.assertFalse(self.page.evaluate(RUN, "popover")["open"])
