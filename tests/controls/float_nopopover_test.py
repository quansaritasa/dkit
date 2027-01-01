"""Without the popover API (older WebKit), a menu still closes on an outside press and on Escape (the top one only), and a press
on its anchor closes it without the same click reopening it.

Run: cd tests && python3 -m unittest controls.float_nopopover_test   (needs playwright)
"""
from kitpage import KitPage

OPEN = """async () => {
  const kit = await import('/kit/kit.js');
  const b = kit.btn('', null, 'Open'); b.id = 'a';
  const out = kit.btn('', null, 'Out'); out.id = 'out';
  document.body.replaceChildren(b, out);
  kit.dropdown(b, [{ label: 'One', value: 1 }, { label: 'More', sub: [{ label: 'Two', value: 2 }] }]);
  b.click();
  await new Promise((r) => setTimeout(r, 30));
  return { popover: document.querySelector('.k-menu').hasAttribute('popover') };
}"""


class NoPopoverApi(KitPage):
    def setUp(self):
        self.page = self.browser.new_page(viewport={"width": 900, "height": 700})
        self.errors = []
        self.page.on("pageerror", lambda e: self.errors.append(str(e)))
        self.page.add_init_script("delete HTMLElement.prototype.showPopover")
        self.page.goto(self.url)

    def menus(self):
        return self.page.locator(".k-menu").count()

    def test_outside_press_closes(self):
        self.assertFalse(self.page.evaluate(OPEN)["popover"], "popover API still present: test proves nothing")
        self.page.click("#out")
        self.assertEqual(self.menus(), 0)

    def test_escape_closes_top_only(self):
        self.page.evaluate(OPEN)
        self.page.keyboard.press("ArrowDown")  # to More
        self.page.keyboard.press("ArrowRight")
        self.page.wait_for_selector(".k-menu[data-k-sub]")
        self.page.keyboard.press("Escape")
        self.assertEqual(self.menus(), 1, "Escape closes the submenu only")
        self.page.keyboard.press("Escape")
        self.assertEqual(self.menus(), 0)

    def test_anchor_press_does_not_reopen(self):
        self.page.evaluate(OPEN)
        self.page.click("#a")
        self.page.wait_for_timeout(50)
        self.assertEqual(self.menus(), 0)
