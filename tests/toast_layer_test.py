"""toast() over an open modal dialog: the stack is drawn in the top layer above it and keeps its corner.
The dialog still makes the stack inert, so a click closes a toast only after the dialog goes.

Run: cd tests && python3 -m unittest toast_layer_test   (needs playwright; no Go needed)
"""
import unittest

from kitpage import KitPage

OPEN = """async () => {
  const kit = await import('/kit/kit.js');
  kit.toast('before', 'info', 0);
  kit.dialog({ title: 'T', body: 'x'.repeat(4000), size: 'lg' });
  await new Promise((r) => setTimeout(r, 50));
  kit.toast('over the dialog', 'success', 0);
}"""


class ToastLayer(KitPage):
    def test_toast_shows_above_modal_dialog(self):
        self.page.evaluate(OPEN)
        self.page.locator("dialog[open]").wait_for()
        t = self.page.locator(".k-toast:has-text('over the dialog')")
        t.wait_for()
        t.evaluate("e => Promise.all(e.getAnimations().map(a => a.finished))")
        clip = t.bounding_box()
        shown = self.page.screenshot(clip=clip)
        self.page.evaluate("document.querySelector('.k-toasts').style.visibility = 'hidden'")
        bare = self.page.screenshot(clip=clip)
        self.page.evaluate("document.querySelector('.k-toasts').style.visibility = ''")
        self.assertNotEqual(shown, bare, "toast is drawn under the dialog")
        self.assertTrue(self.page.locator(".k-toasts").evaluate("e => e.matches(':popover-open')"))
        box = self.page.locator(".k-toasts").bounding_box()
        self.assertGreater(box["x"] + box["width"], 900 - 40)  # still bottom-right, not the UA popover centre
        self.assertGreater(box["y"] + box["height"], 700 - 40)
        self.page.keyboard.press("Escape")
        self.page.locator("dialog[open]").wait_for(state="detached")
        t.click()
        t.wait_for(state="detached")


if __name__ == "__main__":
    unittest.main()
