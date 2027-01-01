"""toast() stack limit and hover/focus pause in the real page.

Run: cd tests && python3 -m unittest services.toast.toast_stack_test   (needs playwright; no Go needed)
"""
import unittest

from kitpage import KitPage

FILL = """async () => {
  const kit = await import('/kit/kit.js');
  kit.toast.config({ max: 5 });
  for (let i = 1; i <= 7; i++) kit.toast('t' + i, 'info', 0);
}"""


class ToastStack(KitPage):
    def test_oldest_dropped_past_max(self):
        self.page.evaluate(FILL)
        self.page.wait_for_function("document.querySelectorAll('.k-toast:not(.k-toast-out)').length === 5")
        self.assertEqual(self.page.locator(".k-toast:not(.k-toast-out)").first.inner_text(), "t3")

    def test_hover_pauses_then_resumes(self):
        self.page.evaluate("async () => { const kit = await import('/kit/kit.js'); kit.toast('slow', 'info', 600); }")
        t = self.page.locator(".k-toast:has-text('slow')")
        t.wait_for()
        t.hover()
        self.page.wait_for_timeout(1000)
        self.assertEqual(t.count(), 1, "closed while hovered")
        self.page.mouse.move(5, 5)
        t.wait_for(state="detached", timeout=3000)

    def test_focus_pauses_and_outlasts_pointer_leave(self):
        self.page.evaluate("async () => { const kit = await import('/kit/kit.js'); kit.toast('kept', 'info', 600); }")
        t = self.page.locator(".k-toast:has-text('kept')")
        t.wait_for()
        t.focus()
        t.hover()
        self.page.mouse.move(5, 5)  # pointer leaves, focus stays: still paused
        self.page.wait_for_timeout(1000)
        self.assertEqual(t.count(), 1, "closed while focused")
        self.page.evaluate("document.activeElement.blur()")
        t.wait_for(state="detached", timeout=3000)

    def test_hovered_toast_survives_overflow(self):
        self.page.evaluate("async () => { const kit = await import('/kit/kit.js'); kit.toast.config({ max: 2 }); kit.toast('held', 'info', 0); kit.toast('b', 'info', 0); }")
        t = self.page.locator(".k-toast:has-text('held')")
        t.hover()
        self.page.evaluate("async () => { const kit = await import('/kit/kit.js'); kit.toast('c', 'info', 0); }")
        self.page.wait_for_function("![...document.querySelectorAll('.k-toast:not(.k-toast-out)')].some((x) => x.textContent === 'b')")
        self.assertEqual(t.evaluate("(x) => x.classList.contains('k-toast-out')"), False, "hovered toast was evicted")


if __name__ == "__main__":
    unittest.main()
