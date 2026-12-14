"""Every popup with a dimmed background closes on a click there, and only there.

Run: cd tests && python3 -m unittest backdrop_test   (needs playwright; no Go needed)
"""
import unittest

from kitpage import KitPage

# name: (opener, selector of the node that exists while open, selector of the visible box)
POPUPS = {
    "dialog": ("kit.dialog({ title: 'T', body: 'hello' })", "dialog.k-dialog", "dialog.k-dialog"),
    "movable": ("kit.dialog({ title: 'T', body: 'hello', movable: true })", "dialog.k-dialog", "dialog.k-dialog"),
    "confirm": ("kit.confirm('Sure?')", "dialog.k-dialog", "dialog.k-dialog"),
    "shortcuts": ("kit.shortcuts.help()", "dialog.k-shortcuts", "dialog.k-shortcuts"),
    "palette": ("kit.palette({ items: [{ id: 'a', label: 'A' }] })", "dialog.k-palette", "dialog.k-palette"),
    "folderpicker": ("kit.folderpicker()", "dialog.k-folderpicker", "dialog.k-folderpicker"),
    "remoteconnect": ("kit.remoteconnect()", "dialog.k-remote", "dialog.k-remote"),
    "win": ("kit.win({ title: 'T', body: 'hello' })", ".k-win-layer", ".k-win"),
    "drawer": ("kit.drawer({ title: 'T', body: 'hello' })", ".k-drawer", ".k-drawer-panel"),
}


class Backdrop(KitPage):
    def open(self, name):
        opener, node, box = POPUPS[name]
        self.page.goto(self.url)
        self.page.evaluate("async () => { const kit = await import('/kit/kit.js'); "
            "kit.setTransport({ name: 'test', call: async () => ({ repos: [], url: '' }) }); %s; }" % opener)
        self.page.locator(node).wait_for(state="attached")
        self.page.locator(box).evaluate("e => Promise.all(e.getAnimations({ subtree: true }).map(a => a.finished))")
        return self.page.locator(node), self.page.locator(box).bounding_box()

    def outside(self, box):
        # drawer hugs the left edge, so take the bottom right corner
        point = (890, 690)
        self.assertFalse(box["x"] <= point[0] <= box["x"] + box["width"] and box["y"] <= point[1] <= box["y"] + box["height"])
        return point

    def test_click_on_dimmed_background_closes(self):
        for name in POPUPS:
            with self.subTest(name):
                node, box = self.open(name)
                self.page.mouse.click(*self.outside(box))
                node.wait_for(state="detached", timeout=2000)

    def test_click_inside_or_drag_out_keeps_it_open(self):
        for name in POPUPS:
            with self.subTest(name):
                node, box = self.open(name)
                inside = (box["x"] + 3, box["y"] + box["height"] / 2)  # left padding, clear of rounded corners
                self.page.mouse.click(*inside)
                self.page.mouse.move(*inside)
                self.page.mouse.down()
                self.page.mouse.move(*self.outside(box), steps=4)
                self.page.mouse.up()
                self.page.wait_for_timeout(350)
                self.assertEqual(node.count(), 1)


if __name__ == "__main__":
    unittest.main()
