"""tree: multi-select (Mod+click, Shift range, Shift+arrows, Mod+A), pointer drag onto a branch or the top level, wrapped names.

Run: cd tests && python3 -m unittest widgets.tree.tree_more_test   (needs playwright; no Go needed)
"""
from kitpage import KitPage

MOUNT = """async (wrap) => {
  const kit = await import('/kit/kit.js');
  window.log = [];
  const long = 'A very long file name that cannot fit on one line of this narrow tree at all, so it wraps';
  const nodes = [
    { id: 'a', label: 'A', children: [{ id: 'a1', label: 'A1' }, { id: 'a2', label: 'A2' }] },
    { id: 'b', label: 'B', children: [{ id: 'b1', label: 'B1' }] },
    { id: 'c', label: wrap ? long : 'C' },
    { id: 'd', label: 'D' },
  ];
  window.t = kit.tree(nodes, { multi: true, wrap, expanded: ['a'], toggleOnClick: false,
    onPick: (ids) => log.push(['pick', ids.join()]),
    drag: { onDrop: (ids, to) => log.push(['drop', ids.join(), to ? to.id : null]) } });
  t.style.cssText = 'width:14rem;--k-tree-h:24rem;height:24rem';
  document.body.replaceChildren(t);
}"""
ROW = '.k-tree-item[data-id="{}"]'
PICKED = "[...t.querySelectorAll('[aria-selected=true]')].map((r) => r.dataset.id).join()"


class TreeMore(KitPage):
    def open(self, wrap=False):
        self.page.goto(self.url)
        self.page.evaluate(MOUNT, wrap)
        self.page.wait_for_selector("[role=treeitem]")

    def log(self):
        return self.page.evaluate("window.log")

    def drag(self, src, dst, dy=0):
        a, b = self.page.locator(src).bounding_box(), self.page.locator(dst).bounding_box()
        self.page.mouse.move(a["x"] + 30, a["y"] + a["height"] / 2)
        self.page.mouse.down()
        self.page.mouse.move(b["x"] + 30, b["y"] + b["height"] / 2 + dy, steps=8)
        self.page.mouse.up()

    def test_mod_click_shift_click_and_keys(self):
        self.open()
        self.page.click(ROW.format("a1"))
        self.page.click(ROW.format("c"), modifiers=["ControlOrMeta"])
        self.assertEqual(self.page.evaluate(PICKED), "a1,c")
        self.page.click(ROW.format("a"), modifiers=["Shift"])  # range from the last Mod click (c) up to a
        self.assertEqual(self.page.evaluate(PICKED), "a,a1,a2,b,c")
        self.assertEqual(self.page.evaluate("t.picked().join()"), "a,a1,a2,b,c")
        self.page.focus(".k-tree")
        self.page.keyboard.press("ControlOrMeta+a")
        self.assertEqual(self.page.evaluate(PICKED), "a,a1,a2,b,c,d")
        self.assertEqual(self.page.get_attribute(".k-tree", "aria-multiselectable"), "true")
        self.page.click(ROW.format("d"))  # a plain click picks one again
        self.page.keyboard.press("Shift+ArrowUp")
        self.assertEqual(self.page.evaluate(PICKED), "c,d")
        self.assertEqual(self.log()[-1], ["pick", "c,d"])

    def test_drag_onto_a_branch_carries_the_picked_rows(self):
        self.open()
        self.page.click(ROW.format("c"))
        self.page.click(ROW.format("d"), modifiers=["ControlOrMeta"])
        self.drag(ROW.format("d"), ROW.format("b"))
        self.assertEqual(self.log()[-1], ["drop", "c,d", "b"])
        self.assertEqual(self.page.locator(".k-tree-ghost, [data-dragging], [data-drop]").count(), 0)

    def test_no_drop_onto_a_leaf_or_into_itself_and_top_level_below_rows(self):
        self.open()
        self.drag(ROW.format("a2"), ROW.format("d"))  # a leaf: nothing
        self.drag(ROW.format("a"), ROW.format("a2"))  # inside itself: nothing
        self.assertEqual([x for x in self.log() if x[0] == "drop"], [])
        self.drag(ROW.format("a1"), ROW.format("d"), dy=200)  # the empty space below: top level
        self.assertEqual(self.log()[-1], ["drop", "a1", None])

    def test_holding_over_a_closed_branch_opens_it_and_escape_cancels(self):
        self.open()
        a, b = self.page.locator(ROW.format("d")).bounding_box(), self.page.locator(ROW.format("b")).bounding_box()
        self.page.mouse.move(a["x"] + 30, a["y"] + 5)
        self.page.mouse.down()
        self.page.mouse.move(b["x"] + 30, b["y"] + 5, steps=6)
        self.page.wait_for_selector(ROW.format("b1"), timeout=3000)
        self.page.keyboard.press("Escape")
        self.page.mouse.up()
        self.assertEqual([x for x in self.log() if x[0] == "drop"], [])

    def test_wrapped_names_grow_their_row_and_push_the_next(self):
        self.open(wrap=True)
        c, d = self.page.locator(ROW.format("c")).bounding_box(), self.page.locator(ROW.format("d")).bounding_box()
        one = self.page.locator(ROW.format("a1")).bounding_box()["height"]
        self.assertGreater(c["height"], one * 1.8)
        self.assertAlmostEqual(d["y"], c["y"] + c["height"], delta=1)
        self.assertEqual(self.page.evaluate("getComputedStyle(t.querySelector('[data-id=\"c\"] .k-tree-label')).whiteSpace"), "normal")

    def test_wrapped_tree_stays_virtual(self):
        self.page.goto(self.url)
        self.page.evaluate("""async () => {
          const kit = await import('/kit/kit.js');
          const nodes = Array.from({ length: 20000 }, (_, i) => ({ id: 'n' + i, label: i % 7 ? 'Row ' + i : 'A long wrapped name for row ' + i + ' that takes two lines' }));
          window.t = kit.tree(nodes, { wrap: true });
          t.style.cssText = 'width:12rem;--k-tree-h:20rem;height:20rem';
          document.body.replaceChildren(t);
        }""")
        self.page.wait_for_selector("[role=treeitem]")
        self.assertLess(self.page.locator("[role=treeitem]").count(), 80)
        self.page.evaluate("t.select('n15000')")
        self.page.wait_for_selector(ROW.format("n15000"))
        r = self.page.locator(ROW.format("n15000")).bounding_box(), self.page.locator(".k-tree").bounding_box()
        self.assertTrue(r[1]["y"] - 1 <= r[0]["y"] <= r[1]["y"] + r[1]["height"])
