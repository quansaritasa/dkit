"""Tooltips and the inspector still work on top of an open popup.

Run: cd tests && python3 -m unittest popup_tools_test   (needs playwright; no Go needed)
"""
import unittest

from kitpage import KitPage

PANEL = """() => {
  const host = document.querySelector('[data-uii]');
  const panel = host.shadowRoot.querySelector('.panel');
  const r = panel.getBoundingClientRect();
  return { x: r.x + r.width / 2, y: r.y + 10, onTop: document.elementFromPoint(r.x + r.width / 2, r.y + 10) === host };
}"""


class Tooltips(KitPage):
    def kit(self, js):
        self.page.evaluate("async () => { const kit = await import('/kit/kit.js'); %s; }" % js)

    def tip(self):
        tip = self.page.locator(".k-tip:popover-open")
        tip.wait_for(timeout=2000)
        box = tip.bounding_box()
        size = self.page.viewport_size
        self.assertGreaterEqual(box["x"], 0)
        self.assertGreaterEqual(box["y"], 0)
        self.assertLessEqual(box["x"] + box["width"], size["width"])
        self.assertLessEqual(box["y"] + box["height"], size["height"])
        return tip, box

    def test_tooltip_leaves_the_dialog_box(self):
        self.kit("kit.dialog({ body: kit.iconBtn('sm', 'trash', 'Delete this whole item') })")
        self.page.hover(".k-dialog-body button")
        tip, box = self.tip()
        self.assertEqual(tip.inner_text(), "Delete this whole item")
        self.assertLess(box["x"], self.page.locator("dialog").bounding_box()["x"])  # wider than the room beside the button
        self.assertEqual(self.page.evaluate("getComputedStyle(document.querySelector('dialog button[data-tip]'), '::after').content"), "none")
        self.page.mouse.move(5, 5)
        self.assertEqual(self.page.locator(".k-tip").count(), 0)

    def test_window_button_tooltip_follows_its_new_label(self):
        self.kit("kit.win({ title: 'T', body: 'hello' })")
        self.page.click(".k-win-head [aria-label=Maximize]")
        self.page.mouse.move(5, 300)
        self.page.hover(".k-win-head [aria-label=Restore]")
        self.assertEqual(self.tip()[0].inner_text(), "Restore")

    def test_tooltip_sits_above_its_owner_on_both_paths(self):
        self.kit("document.body.append(Object.assign(document.createElement('button'), { id: 'b', textContent: 'B', style: 'position:fixed;left:200px;top:200px' }))")
        self.page.evaluate("document.getElementById('b').dataset.tip = 'Hi'")
        for forced in (False, True):
            if forced:
                self.page.evaluate("() => { const f = CSS.supports.bind(CSS); CSS.supports = (q) => /position-anchor/.test(q) ? false : f(q); }")
            self.page.mouse.move(5, 5)
            self.page.hover("#b")
            tip, box = self.tip()
            owner = self.page.locator("#b").bounding_box()
            self.assertEqual(tip.get_attribute("data-side") is None, forced)
            self.assertLess(box["y"] + box["height"], owner["y"])
            self.assertAlmostEqual(box["x"] + box["width"] / 2, owner["x"] + owner["width"] / 2, delta=2)


class Inspector(KitPage):
    def start(self):
        self.page.add_script_tag(url=self.url + "kit/inspector/ui-inspector.js")

    def kit(self, js):
        self.page.evaluate("async () => { const kit = await import('/kit/kit.js'); %s; }" % js)
        self.page.wait_for_timeout(300)  # k-pop

    def pick_in_dialog(self):
        body = self.page.locator(".k-dialog-body").bounding_box()
        self.page.mouse.click(body["x"] + 30, body["y"] + 30)
        self.page.wait_for_timeout(200)
        panel = self.page.evaluate(PANEL)
        self.assertTrue(panel["onTop"])
        self.page.mouse.click(panel["x"], panel["y"])  # a press on the panel must not count as a backdrop click
        self.assertEqual(self.page.locator("dialog[open]").count(), 1)

    def test_dialog_opened_before_the_inspector(self):
        self.start()
        self.kit("kit.dialog({ title: 'T', body: 'hello' })")
        self.page.evaluate("window.UIInspector.toggle()")
        self.pick_in_dialog()

    def test_dialog_opened_and_closed_while_inspecting(self):
        self.start()
        self.page.evaluate("window.UIInspector.toggle()")
        for _ in range(2):  # the dialog takes the panel with it when it is removed; it must come back
            self.kit("kit.dialog({ title: 'T', body: 'hello' })")
            self.pick_in_dialog()
            self.page.evaluate("document.querySelector('dialog').remove()")  # inspecting swallows clicks on OK
            self.page.wait_for_function("document.querySelector('[data-uii]')?.parentNode === document.documentElement")


if __name__ == "__main__":
    unittest.main()
