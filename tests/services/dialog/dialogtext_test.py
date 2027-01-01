"""dialog({ title, body: string }): the detail text sits in its own block and does not look like the title.

Run: cd tests && python3 -m unittest dialogtext_test   (needs playwright; no Go needed)
"""
import unittest

from kitpage import KitPage

OPEN = """async () => {
  const kit = await import('/kit/kit.js');
  kit.confirm('Delete the task and its chat?', { title: 'Delete task' });
}"""

STYLE = """() => {
  const t = getComputedStyle(document.querySelector('.k-dialog .k-win-title'));
  const h = getComputedStyle(document.querySelector('.k-dialog .k-win-head'));
  const x = getComputedStyle(document.querySelector('.k-dialog-text'));
  return { tf: parseFloat(t.fontSize), xf: parseFloat(x.fontSize), tc: t.color, xc: x.color, line: h.borderBottomStyle };
}"""


class DialogText(KitPage):
    def test_title_and_detail_differ(self):
        self.page.evaluate(OPEN)
        self.page.locator("dialog.k-dialog[open] .k-dialog-text").wait_for()
        self.assertEqual(self.page.locator(".k-dialog-text").text_content(), "Delete the task and its chat?")
        s = self.page.evaluate(STYLE)
        self.assertGreater(s["tf"], s["xf"])
        self.assertNotEqual(s["tc"], s["xc"])
        self.assertEqual(s["line"], "solid")

    def test_text_names_and_describes(self):
        self.page.evaluate("async () => { const kit = await import('/kit/kit.js'); kit.confirm('Discard changes?'); }")
        self.page.locator("dialog.k-dialog[open] .k-dialog-text").wait_for()
        aria = self.page.evaluate("""() => { const d = document.querySelector('dialog.k-dialog[open]'), x = d.querySelector('.k-dialog-text');
          return [d.getAttribute('aria-labelledby') === x.id, d.getAttribute('aria-describedby') === x.id, !!x.id]; }""")
        self.assertEqual(aria, [True, True, True])

    def test_title_names_text_describes(self):
        self.page.evaluate(OPEN)
        self.page.locator("dialog.k-dialog[open] .k-dialog-text").wait_for()
        got = self.page.evaluate("""() => { const d = document.querySelector('dialog.k-dialog[open]');
          return [document.getElementById(d.getAttribute('aria-labelledby')).textContent, document.getElementById(d.getAttribute('aria-describedby')).textContent]; }""")
        self.assertEqual(got, ["Delete task", "Delete the task and its chat?"])

    def test_node_body_is_kept(self):
        self.page.evaluate("""async () => {
          const kit = await import('/kit/kit.js');
          const p = document.createElement('p'); p.id = 'own'; p.textContent = 'x';
          kit.dialog({ title: 'T', body: p });
        }""")
        self.page.locator("dialog.k-dialog[open] #own").wait_for()
        self.assertEqual(self.page.locator(".k-dialog-text").count(), 0)


if __name__ == "__main__":
    unittest.main()
