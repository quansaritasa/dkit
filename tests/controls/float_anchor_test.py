"""An anchored menu or popover closes when its anchor leaves the page (re-rendered while open), instead of falling to the corner,
also when the anchor was already scrolled out of view when it left.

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

HIDDEN = """async () => {
  const kit = await import('/kit/kit.js');
  const b = kit.btn('', null, 'Open');
  const box = document.createElement('div'); box.style.cssText = 'height:100px;overflow:auto';
  const pad = document.createElement('div'); pad.style.height = '400px';
  box.append(b, pad); document.body.replaceChildren(box);
  kit.menu(b, [{ label: 'One', value: 1 }]);
  await new Promise((r) => setTimeout(r, 30));
  const anchored = !!document.querySelector('.k-menu')?.dataset.anchor;
  box.scrollTop = 300;  // the anchor is clipped out of view, still on the page
  await new Promise((r) => setTimeout(r, 100));
  const still = !!document.querySelector('.k-menu');
  b.remove();
  await new Promise((r) => setTimeout(r, 100));
  return { anchored, still, open: !!document.querySelector('.k-menu') };
}"""


class AnchorGone(KitPage):
    def test_menu_closes(self):
        got = self.page.evaluate(RUN, "menu")
        self.assertTrue(got["anchored"], "browser lacks anchor positioning: test proves nothing")
        self.assertFalse(got["open"])

    def test_popover_closes(self):
        self.assertFalse(self.page.evaluate(RUN, "popover")["open"])

    def test_closes_when_removed_out_of_view(self):
        got = self.page.evaluate(HIDDEN)
        self.assertTrue(got["anchored"], "browser lacks anchor positioning: test proves nothing")
        self.assertTrue(got["still"], "scrolling the anchor out of view alone must not close it")
        self.assertFalse(got["open"])
