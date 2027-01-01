"""dialog: Enter presses the last (primary) button unless focus is on a control that owns Enter.

Run: python3 -m unittest discover -s tests -p dialogenter_test.py   (needs playwright; no Go needed)
"""
import unittest

from kitpage import KitPage

OPEN = """async (body) => {
  const kit = await import('/kit/kit.js');
  window.__v = 'pending';
  let b = body;
  if (body === 'input') { b = document.createElement('textarea'); b.id = 'ta'; }
  kit.dialog({ body: b, buttons: [{ label: 'Cancel', value: 'no' }, { label: 'Delete', value: 'yes', variants: 'danger' }] })
    .then((v) => { window.__v = v; });
}"""


class DialogEnter(KitPage):
    def test_enter_presses_primary(self):
        self.page.evaluate(OPEN, "Delete it?")
        self.page.locator("dialog.k-dialog[open]").wait_for()
        self.page.keyboard.press("Enter")
        self.page.wait_for_function("window.__v !== 'pending'")
        self.assertEqual(self.page.evaluate("window.__v"), "yes")

    def test_held_enter_does_not_accept(self):
        self.page.evaluate(OPEN, "Delete it?")
        self.page.locator("dialog.k-dialog[open]").wait_for()
        self.page.evaluate("document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', repeat: true, bubbles: true }))")
        self.page.wait_for_timeout(150)
        self.assertEqual(self.page.evaluate("window.__v"), "pending")

    def test_enter_on_focused_button_presses_that_button(self):
        self.page.evaluate(OPEN, "Delete it?")
        self.page.locator("dialog.k-dialog[open] button", has_text="Cancel").focus()
        self.page.keyboard.press("Enter")
        self.page.wait_for_function("window.__v !== 'pending'")
        self.assertEqual(self.page.evaluate("window.__v"), "no")

    def test_enter_in_textarea_stays_text(self):
        self.page.evaluate(OPEN, "input")
        self.page.locator("#ta").focus()
        self.page.keyboard.press("Enter")
        self.page.wait_for_timeout(150)
        self.assertEqual(self.page.evaluate("window.__v"), "pending")


if __name__ == "__main__":
    unittest.main()
