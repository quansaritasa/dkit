"""kit.tabbar: paints tabs, selects, closes, keys move focus and tabs, drag reorders and moves a tab to the other bar.

Run: cd tests && python3 -m unittest widgets.tabbar_test   (needs playwright)
"""
from kitpage import KitPage

SETUP = """async () => {
  document.body.innerHTML = '<div id="strip" style="width:520px"></div><div id="rail" style="width:180px;height:260px"></div>';
  const kit = await import('/kit/kit.js');
  window.log = [];
  const model = { strip: [{ id: 'fav', label: 'Favorites', pinned: true, badge: 3 }, { id: 'a', label: 'Alpha', closable: true }, { id: 'b', label: 'Beta', closable: true, dirty: true }],
                  rail: [{ id: 'c', label: 'Gamma' }] };
  let active = 'a';
  const paint = () => { window.strip.set(model.strip, active); window.rail.set(model.rail, active); };
  const onMove = ({ id, bar, order, from }) => {
    window.log.push(['move', id, from, bar, order.join()]);
    const all = [...model.strip, ...model.rail], it = all.find((x) => x.id === id);
    for (const k of ['strip', 'rail']) model[k] = model[k].filter((x) => x.id !== id);
    model[bar] = order.map((x) => (x === id ? it : model[bar].find((y) => y.id === x)));
    paint();
  };
  const opts = { group: 'g', onMove, onSelect: (id) => { window.log.push(['select', id]); active = id; paint(); },
    onClose: (id) => window.log.push(['close', id]), onContext: (e, id) => window.log.push(['menu', id]) };
  window.strip = kit.tabbar(document.getElementById('strip'), { ...opts, name: 'strip' });
  window.rail = kit.tabbar(document.getElementById('rail'), { ...opts, name: 'rail', vertical: true });
  paint();
}"""


class Tabbar(KitPage):
    def open(self):
        self.page.set_viewport_size({"width": 1000, "height": 600})
        self.page.goto(self.url)
        self.page.evaluate(SETUP)

    def log(self):
        return self.page.evaluate("window.log")

    def ids(self, bar):
        return self.page.evaluate(f"[...document.querySelectorAll('#{bar} > .k-tabbar-tab')].map((n) => n.dataset.id).join()")

    def drag(self, src, dst, dx=0, dy=0):
        a, b = self.page.locator(src).bounding_box(), self.page.locator(dst).bounding_box()
        self.page.mouse.move(a["x"] + a["width"] / 2, a["y"] + a["height"] / 2)
        self.page.mouse.down()
        self.page.mouse.move(b["x"] + b["width"] / 2 + dx, b["y"] + b["height"] / 2 + dy, steps=8)
        self.page.mouse.up()

    def test_paints_roles_and_parts(self):
        self.open()
        self.assertEqual(self.page.get_attribute("#strip", "role"), "tablist")
        self.assertEqual(self.page.get_attribute("#rail", "aria-orientation"), "vertical")
        self.assertEqual(self.ids("strip"), "fav,a,b")
        self.assertEqual(self.page.get_attribute('[data-id="a"]', "aria-selected"), "true")
        self.assertEqual(self.page.get_attribute('[data-id="a"]', "tabindex"), "0")
        self.assertEqual(self.page.locator('[data-id="fav"] .k-tabbar-badge').text_content(), "3")
        self.assertEqual(self.page.locator('[data-id="fav"] .k-tabbar-x').count(), 0)  # pinned: no close
        self.assertIsNotNone(self.page.get_attribute('[data-id="b"]', "data-dirty"))

    def test_reuses_k_tabs_and_their_variants(self):
        self.open()
        self.assertEqual(self.page.evaluate("[...document.getElementById('strip').classList].slice(0, 2).join()"), "k-tabs,k-tabbar")
        self.assertEqual(self.page.locator("#strip > .k-tab.k-tabbar-tab").count(), 3)
        radius = "getComputedStyle(document.querySelector('#strip [data-id=\"a\"]')).borderTopRightRadius"
        plain = self.page.evaluate(radius)
        self.page.evaluate("document.getElementById('strip').classList.add('k-tabs-pills')")
        self.assertNotEqual(self.page.evaluate(radius), plain)  # a k-tabs-* variant on the host styles the tabs
        # data-manual keeps the shared k-tabs handler out: with no repaint, only the bar's own "change" (the id) fires
        got = self.page.evaluate("""async () => {
          const kit = await import('/kit/kit.js'), host = document.createElement('div'), got = [];
          document.body.append(host);
          const bar = kit.tabbar(host);
          bar.set([{ id: 'x', label: 'Ex' }, { id: 'y', label: 'Why' }], 'x');
          host.addEventListener('change', (e) => got.push(e.detail));
          host.querySelector('[data-id="y"]').click();
          return [got, host.querySelector('[data-id="y"]').getAttribute('aria-selected')];
        }""")
        self.assertEqual(got, [["y"], "false"])

    def test_click_selects_close_and_menu(self):
        self.open()
        self.page.click('[data-id="b"] .k-tabbar-label')
        self.page.click('[data-id="a"] .k-tabbar-x')
        self.page.click('[data-id="c"]', button="right")
        self.assertEqual(self.log(), [["select", "b"], ["close", "a"], ["menu", "c"]])
        self.assertEqual(self.page.get_attribute('[data-id="b"]', "aria-selected"), "true")

    def test_keys(self):
        self.open()
        self.page.focus('[data-id="a"]')
        self.page.keyboard.press("ArrowRight")
        self.assertEqual(self.page.evaluate("document.activeElement.dataset.id"), "b")
        self.page.keyboard.press("Home")
        self.assertEqual(self.page.evaluate("document.activeElement.dataset.id"), "fav")
        self.page.keyboard.press("End")
        self.page.keyboard.press("Enter")
        self.page.keyboard.press("Delete")
        self.page.keyboard.press("Control+Shift+ArrowLeft")
        self.assertEqual(self.log(), [["select", "b"], ["close", "b"], ["move", "b", None, "strip", "fav,b,a"]])
        self.assertEqual(self.page.evaluate("document.activeElement.dataset.id"), "b")  # focus follows the moved tab

    def test_drag_reorders_within_a_bar(self):
        self.open()
        self.drag('[data-id="b"]', '[data-id="fav"]', dx=-20)
        self.assertEqual(self.ids("strip"), "b,fav,a")
        self.assertEqual(self.log(), [["move", "b", "strip", "strip", "b,fav,a"]])  # no select from the drag's click

    def test_drag_moves_to_the_other_bar_and_cleans_up(self):
        self.open()
        self.drag('[data-id="a"]', '[data-id="c"]', dy=10)
        self.assertEqual(self.ids("strip"), "fav,b")
        self.assertEqual(self.ids("rail"), "c,a")
        left = self.page.evaluate("document.querySelectorAll('.k-tabbar-slot, .k-tabbar-ghost, [data-dragging], [data-drop-ready]').length")
        self.assertEqual(left, 0)

    def test_escape_cancels_a_drag(self):
        self.open()
        a = self.page.locator('[data-id="a"]').bounding_box()
        self.page.mouse.move(a["x"] + 10, a["y"] + 10)
        self.page.mouse.down()
        self.page.mouse.move(a["x"] + 200, a["y"] + 10, steps=5)
        self.assertEqual(self.page.locator(".k-tabbar-slot").count(), 1)
        self.page.keyboard.press("Escape")
        self.page.mouse.up()
        self.assertEqual(self.log(), [])
        self.assertEqual(self.page.locator(".k-tabbar-slot, .k-tabbar-ghost").count(), 0)

    def test_wheel_scrolls_the_strip_and_overflow_is_marked(self):
        self.open()
        self.page.evaluate("window.strip.set(Array.from({ length: 12 }, (_, i) => ({ id: 't' + i, label: 'Tab number ' + i })), 't11')")
        self.assertIsNotNone(self.page.get_attribute("#strip", "data-overflow"))
        self.assertGreater(self.page.evaluate("document.getElementById('strip').scrollLeft"), 0)  # active tab scrolled into view
        self.page.evaluate("document.getElementById('strip').scrollLeft = 0")
        self.page.mouse.move(100, self.page.locator("#strip").bounding_box()["y"] + 10)
        self.page.mouse.wheel(0, 120)
        self.assertGreater(self.page.evaluate("document.getElementById('strip').scrollLeft"), 0)

    def test_a_field_inside_a_tab_keeps_its_keys(self):
        self.open()
        self.page.evaluate("document.querySelector('[data-id=\"a\"] .k-tabbar-label').replaceWith(Object.assign(document.createElement('input'), { id: 'ren' }))")
        self.page.focus("#ren")
        self.page.keyboard.type("x y")
        self.page.keyboard.press("Enter")
        self.assertEqual(self.page.input_value("#ren"), "x y")
        self.assertEqual(self.log(), [])
