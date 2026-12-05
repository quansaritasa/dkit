"""shortcuts: register/unregister, mod+key, chords, typing guard, allowInInput, help dialog.

Run: cd tests && python3 -m unittest shortcuts_test   (needs playwright; no Go needed)
"""
import unittest

from kitpage import KitPage

MOUNT = """async () => {
  const kit = await import('/kit/kit.js');
  window.kit = kit; window.hits = [];
  document.body.innerHTML = '<input id="i"><textarea id="t"></textarea>';
  window.off = kit.shortcuts.register({ keys: 'mod+k', label: 'Open palette', group: 'Nav', run: () => hits.push('k') });
  kit.shortcuts.register({ keys: 'g t', label: 'Go to top', group: 'Nav', run: () => hits.push('gt') });
  kit.shortcuts.register({ keys: 'x', label: 'Typing ok', group: 'Edit', allowInInput: true, run: () => hits.push('x') });
  kit.shortcuts.register({ keys: 'y', label: 'Gated', when: () => false, run: () => hits.push('y') });
}"""


class Shortcuts(KitPage):
    def setUp(self):
        super().setUp()
        self.page.evaluate(MOUNT)
        self.mod = "Meta" if self.page.evaluate("/mac|iphone|ipad/i.test(navigator.platform)") else "Control"

    def hits(self):
        return self.page.evaluate("hits")

    def test_mod_and_unregister(self):
        self.page.keyboard.press(self.mod + "+k")
        self.page.evaluate("off()")
        self.page.keyboard.press(self.mod + "+k")
        self.assertEqual(self.hits(), ["k"])

    def test_chord_and_when(self):
        self.page.keyboard.press("g")
        self.page.keyboard.press("t")
        self.page.keyboard.press("y")
        self.page.keyboard.press("t")
        self.assertEqual(self.hits(), ["gt"])

    def test_typing_guard(self):
        self.page.focus("#i")
        self.page.keyboard.press("g")
        self.page.keyboard.press("t")
        self.page.keyboard.press("x")
        self.assertEqual(self.hits(), ["x"])

    def test_help_dialog(self):
        self.page.keyboard.press("Shift+?")
        d = self.page.locator("dialog.k-shortcuts[open]")
        d.wait_for()
        text = d.inner_text()
        for s in ("Nav", "Edit", "Open palette", "Go to top", "Show keyboard shortcuts"):
            self.assertIn(s.lower(), text.lower())  # headings are upper-cased by CSS
        self.assertNotIn("Gated", text)
        self.page.keyboard.press("Escape")
        self.page.wait_for_selector("dialog.k-shortcuts", state="detached")


if __name__ == "__main__":
    unittest.main()
