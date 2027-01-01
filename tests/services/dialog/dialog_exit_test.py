"""A transitionend that bubbles up from a child (a button's hover fade) must not end the dialog's exit early.

Run: cd tests && python3 -m unittest services.dialog.dialog_exit_test   (needs playwright)
"""
from kitpage import KitPage

RUN = """async () => {
  const kit = await import('/kit/kit.js');
  const p = kit.dialog({ body: 'x' });
  await new Promise((r) => setTimeout(r, 50));
  const d = document.querySelector('dialog.k-dialog');
  const ok = d.querySelector('.k-dialog-foot .k-btn'); ok.click();
  ok.dispatchEvent(new TransitionEvent('transitionend', { bubbles: true, propertyName: 'background-color' }));
  await new Promise((r) => setTimeout(r, 10));
  const early = !d.isConnected;
  await Promise.race([p, new Promise((r) => setTimeout(r, 2000))]);
  return { early, gone: !d.isConnected };
}"""


class DialogExit(KitPage):
    def test_child_transitionend_does_not_cut_the_exit(self):
        got = self.page.evaluate(RUN)
        self.assertFalse(got["early"], "dialog removed on a child's transitionend")
        self.assertTrue(got["gone"])
