"""tree: group header rows (node.header), tiles (opts.tiles, .setTiles), decorate.

Run: cd tests && python3 -m unittest widgets.tree.tree_tiles_test   (needs playwright; no Go needed)
"""
from kitpage import KitPage

MOUNT = """async (o) => {
  const kit = await import('/kit/kit.js');
  window.log = [];
  const files = (p, n) => Array.from({ length: n }, (_, i) => ({ id: p + i, label: 'file ' + p + i + '.png' }));
  const nodes = [
    { id: 'h1', label: 'Today', header: true },
    { id: 'a', label: 'A', children: files('a', 7) },
    ...files('t', 3),
    { id: 'h2', label: 'Older', header: true },
    ...files('o', 2),
  ];
  window.t = kit.tree(nodes, { multi: true, tiles: o.tiles, expanded: ['a'], toggleOnClick: false,
    decorate: (row, n) => { row.dataset.seen = n.id; },
    onPick: (ids) => log.push(ids.join()) });
  t.style.cssText = 'width:30rem;--k-tree-h:40rem;height:40rem;--k-tree-tile-w:8rem;--k-tree-tile-h:6rem';
  document.body.replaceChildren(t);
}"""
ROW = '.k-tree-sizer > [data-id="{}"]'
ACT = "t.querySelector('.k-tree-active')?.dataset.id"


class TreeTiles(KitPage):
    def open(self, tiles=True):
        self.page.goto(self.url)
        self.page.evaluate(MOUNT, {"tiles": tiles})
        self.page.wait_for_selector("[role=treeitem]")

    def box(self, id):
        return self.page.locator(ROW.format(id)).bounding_box()

    def test_headers_are_never_picked_and_arrows_skip_them(self):
        self.open(tiles=False)
        head = self.page.locator(ROW.format("h1"))
        self.assertEqual(head.get_attribute("role"), "presentation")
        self.assertEqual(head.get_attribute("class"), "k-tree-head")
        head.click()
        self.assertEqual(self.page.evaluate("t.value"), None)
        self.page.click(ROW.format("t2"))
        self.page.keyboard.press("ArrowDown")  # over 'Older' onto o0
        self.assertEqual(self.page.evaluate(ACT), "o0")
        self.page.focus(".k-tree")
        self.page.keyboard.press("ControlOrMeta+a")
        self.assertNotIn("h1", self.page.evaluate("t.picked()"))
        self.page.keyboard.press("Home")  # the first row is a header: lands on 'a'
        self.assertEqual(self.page.evaluate(ACT), "a")
        o1 = self.page.locator(ROW.format("o1"))  # headers do not count: a, t0-t2, o0, o1
        self.assertEqual((o1.get_attribute("aria-posinset"), o1.get_attribute("aria-setsize")), ("6", "6"))

    def test_leaves_draw_as_tiles_side_by_side(self):
        self.open()
        a0, a1, a = self.box("a0"), self.box("a1"), self.box("a")
        self.assertIn("k-tree-tile", self.page.get_attribute(ROW.format("a0"), "class"))
        self.assertAlmostEqual(a0["y"], a1["y"], delta=1)  # one line
        self.assertGreater(a1["x"], a0["x"] + a0["width"] - 1)
        self.assertGreater(a0["x"], a["x"] + 4)  # indented under the folder
        self.assertAlmostEqual(a["width"], self.box("h1")["width"], delta=1)  # folders and headers stay full rows
        self.assertGreater(a0["height"], a["height"] * 2)
        cols = self.page.evaluate("[...t.querySelectorAll('.k-tree-tile')].filter((r) => r.dataset.id.startsWith('a') && Math.abs(r.getBoundingClientRect().y - t.querySelector('[data-id=a0]').getBoundingClientRect().y) < 1).length")
        self.assertGreater(cols, 1)
        self.assertLess(cols, 7)
        self.assertGreater(self.box("a%d" % cols)["y"], a0["y"] + a0["height"])  # the next tile wraps to a new line
        self.assertEqual(self.page.get_attribute(ROW.format("a0"), "data-seen"), "a0")

    def test_arrow_keys_walk_the_tile_grid(self):
        self.open()
        self.page.click(ROW.format("a0"))
        self.page.keyboard.press("ArrowRight")
        self.assertEqual(self.page.evaluate(ACT), "a1")
        self.page.keyboard.press("ArrowDown")  # same column, next line
        x = self.box("a1")["x"]
        self.assertAlmostEqual(self.box(self.page.evaluate(ACT))["x"], x, delta=1)
        self.page.keyboard.press("ArrowUp")
        self.assertEqual(self.page.evaluate(ACT), "a1")
        self.page.keyboard.press("ArrowLeft")
        self.assertEqual(self.page.evaluate(ACT), "a0")
        self.page.keyboard.press("ArrowUp")  # up out of the tiles onto the folder row
        self.assertEqual(self.page.evaluate(ACT), "a")

    def test_set_tiles_switches_and_a_resize_recuts_the_lines(self):
        self.open(tiles=False)
        self.assertEqual(self.page.locator(".k-tree-tile").count(), 0)
        self.page.evaluate("t.setTiles(true)")
        self.page.wait_for_selector(".k-tree-tile")
        self.assertEqual(self.page.get_attribute(".k-tree", "data-tiles"), "")
        y0 = self.box("a1")["y"]
        self.page.evaluate("t.style.width = '12rem'")
        self.page.wait_for_function("t.querySelector('[data-id=a1]').getBoundingClientRect().y > %f" % (y0 + 10))
        self.page.evaluate("t.setTiles(false)")
        self.page.wait_for_function("!t.querySelector('.k-tree-tile')")
        self.assertAlmostEqual(self.box("a1")["y"], self.box("a0")["y"] + self.box("a0")["height"], delta=1)

    def test_many_tiles_stay_virtual(self):
        self.page.goto(self.url)
        self.page.evaluate("""async () => {
          const kit = await import('/kit/kit.js');
          const nodes = Array.from({ length: 50000 }, (_, i) => i % 500 ? { id: 'n' + i, label: 'n' + i } : { id: 'n' + i, label: 'group ' + i, header: true });
          window.t = kit.tree(nodes, { tiles: true });
          t.style.cssText = 'width:30rem;--k-tree-h:20rem;height:20rem';
          document.body.replaceChildren(t);
        }""")
        self.page.wait_for_selector(".k-tree-tile")
        self.assertLess(self.page.locator(".k-tree-item").count(), 200)
        self.page.evaluate("t.select('n40001')")
        self.page.wait_for_selector(ROW.format("n40001"))
        r, b = self.box("n40001"), self.page.locator(".k-tree").bounding_box()
        self.assertTrue(b["y"] - 1 <= r["y"] and r["y"] + r["height"] <= b["y"] + b["height"] + 1)

    def test_a_click_in_an_edit_box_does_not_select_the_row(self):
        self.open(tiles=False)
        self.page.evaluate("t.querySelector('[data-id=t1] .k-tree-label').append(Object.assign(document.createElement('input'), { id: 'ed' }))")
        self.page.click("#ed")
        self.assertEqual(self.page.evaluate("t.value"), None)
