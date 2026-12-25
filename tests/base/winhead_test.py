"""dialog, movable dialog, drawer and shortcuts help carry the kit.win head in every skin:
Maximize + Close buttons and a line under the title from the left border to the right border.

Run: cd tests && python3 -m unittest winhead_test   (needs playwright; no Go needed)
"""
import unittest

from kitpage import KitPage
from skincss import skins

OPENERS = {
    "win": "kit.win({ title: 'T', body: 'x' })",
    "dialog": "kit.dialog({ title: 'T', body: 'x' })",
    "movable": "kit.dialog({ title: 'T', body: 'x', movable: true })",
    "drawer": "kit.drawer({ title: 'T', body: 'x', side: 'right' })",
    "shortcuts": "kit.shortcuts.help()",
}
BOX = ".k-win, dialog.k-dialog[open], .k-drawer-panel"
MEASURE = """(sel) => {
  const box = document.querySelector(sel), head = box.querySelector(':scope > .k-win-head');
  if (!head) return null;
  const b = box.getBoundingClientRect(), h = head.getBoundingClientRect(), s = getComputedStyle(box);
  return { line: getComputedStyle(head).borderBottomStyle, left: h.left - b.left - parseFloat(s.borderLeftWidth),
    right: b.right - parseFloat(s.borderRightWidth) - h.right,
    labels: [...head.querySelectorAll('button')].map((x) => x.getAttribute('aria-label')) };
}"""


class WinHead(KitPage):
    def test_head_in_every_skin(self):
        for skin in ["default", *skins()]:
            for name, js in OPENERS.items():
                with self.subTest(skin=skin, opener=name):
                    self.page.reload()
                    self.page.evaluate("(s) => s === 'default' || (document.documentElement.dataset.skin = s)", skin)
                    self.page.evaluate("async () => { window.kit = await import('/kit/kit.js'); %s; }" % js)
                    self.page.wait_for_timeout(350)
                    m = self.page.evaluate(MEASURE, BOX)
                    self.assertIsNotNone(m)
                    self.assertEqual(m["labels"], ["Maximize", "Close"])
                    self.assertEqual(m["line"], "solid")
                    self.assertAlmostEqual(m["left"], 0, delta=0.5)
                    self.assertAlmostEqual(m["right"], 0, delta=0.5)

    def test_drawer_maximize_fills_and_close_closes(self):
        self.page.evaluate("async () => { window.kit = await import('/kit/kit.js'); window.d = kit.drawer({ title: 'T', body: 'x', side: 'right' }); }")
        self.page.wait_for_timeout(350)
        self.page.click(".k-drawer .k-win-head [aria-label=Maximize]")
        self.page.wait_for_timeout(350)
        w = self.page.evaluate("document.querySelector('.k-drawer-panel').getBoundingClientRect().width")
        self.assertAlmostEqual(w, self.page.evaluate("innerWidth"), delta=1)
        self.page.click(".k-drawer .k-win-head [aria-label=Restore]")
        self.page.click(".k-drawer .k-win-head [aria-label=Close]")
        self.page.wait_for_selector(".k-drawer", state="detached")

    def test_dialog_close_resolves_null(self):
        v = self.page.evaluate("""async () => { const kit = await import('/kit/kit.js');
          const p = kit.dialog({ title: 'T', body: 'x' });
          document.querySelector('.k-dialog .k-win-head [aria-label=Close]').click(); return p; }""")
        self.assertIsNone(v)


if __name__ == "__main__":
    unittest.main()
