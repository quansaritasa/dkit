"""kit.contextMenu with a real right-click: the popover="auto" menu shown from the contextmenu event (fired on mousedown
on macOS) must survive the same click's mouseup, and a later left-click outside must still light-dismiss it.
Real mouse, since native popover light dismiss ignores synthetic events.

    python3 -m unittest discover -s tests -p "context_menu_test.py"
"""
from kitpage import KitPage

SETUP = """async () => {
  const kit = await import('/kit/kit.js');
  document.body.innerHTML = '<div id="zone" style="position:fixed;left:50px;top:50px;width:300px;height:200px"></div>';
  kit.contextMenu(document.getElementById('zone'), [{ label: 'One', value: 1 }]);
}"""

OPEN = "() => !!document.querySelector('.k-menu')"


class ContextMenu(KitPage):
    def test_right_click_menu_survives_its_own_mouseup(self):
        self.page.evaluate(SETUP)
        self.page.mouse.move(120, 120)
        self.page.mouse.down(button="right")
        self.page.mouse.up(button="right")
        self.page.wait_for_timeout(50)
        self.assertTrue(self.page.evaluate(OPEN))

    def test_left_click_outside_dismisses(self):
        self.page.evaluate(SETUP)
        self.page.mouse.click(120, 120, button="right")
        self.page.wait_for_timeout(50)
        self.assertTrue(self.page.evaluate(OPEN))
        self.page.mouse.click(600, 500)
        self.page.wait_for_timeout(50)
        self.assertFalse(self.page.evaluate(OPEN))
