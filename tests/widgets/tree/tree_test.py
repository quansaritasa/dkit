"""tree: ARIA roles, click and keyboard navigation, lazy children, selection reveal, zoom-safe indent, 100k-node virtualization.

Run: cd tests && python3 -m unittest tree_test   (needs playwright; no Go needed)
"""
import unittest

from kitpage import KitPage

MOUNT = """async () => {
  const kit = await import('/kit/kit.js');
  window.picked = []; window.loads = 0;
  const nodes = [
    { id: 'a', label: 'A', children: [{ id: 'a1', label: 'A1' }, { id: 'a2', label: 'A2', children: [{ id: 'a2x', label: 'A2X' }] }] },
    { id: 'b', label: 'B', lazy: true },
    { id: 'c', label: 'C' },
  ];
  window.t = kit.tree(nodes, {
    load: (n) => new Promise((ok) => (loads++, setTimeout(() => ok([{ id: n.id + '1', label: n.label + '1' }]), 50))),
    onSelect: (n) => picked.push(n.id),
  });
  document.body.replaceChildren(t);
}"""
VISIBLE = "[...t.querySelectorAll('[role=treeitem] .k-tree-label')].map(x => x.textContent.toLowerCase())"
ACTIVE = "t.querySelector('#' + t.getAttribute('aria-activedescendant')).textContent.toLowerCase()"
BIG = """async () => {
  const kit = await import('/kit/kit.js');
  const nodes = Array.from({ length: 1000 }, (_, d) => ({ id: 'd' + d, label: 'D' + d,
    children: Array.from({ length: 100 }, (_, f) => ({ id: 'd' + d + 'f' + f, label: 'F' + f })) }));
  window.t = kit.tree(nodes, { expanded: nodes.map((n) => n.id) });
  t.style.setProperty('--k-tree-h', '20rem');
  document.body.replaceChildren(t);
}"""


class Tree(KitPage):
    def setUp(self):
        super().setUp()
        self.page.evaluate(MOUNT)
        self.page.wait_for_selector("[role=treeitem]")

    def visible(self):
        return self.page.evaluate(VISIBLE)

    def test_roles_and_collapsed_start(self):
        self.assertEqual(self.page.get_attribute(".k-tree", "role"), "tree")
        self.assertEqual(self.visible(), ["a", "b", "c"])
        self.assertEqual(self.page.get_attribute("[role=treeitem] >> nth=0", "aria-expanded"), "false")
        leaf = "[role=treeitem] >> nth=2"
        self.assertIsNone(self.page.get_attribute(leaf, "aria-expanded"))  # leaf c
        self.assertEqual([self.page.get_attribute(leaf, k) for k in ("aria-level", "aria-setsize", "aria-posinset")], ["1", "3", "3"])

    def test_click_toggles_and_selects(self):
        self.page.click(".k-tree-item >> nth=0")
        self.assertEqual(self.visible(), ["a", "a1", "a2", "b", "c"])
        self.assertEqual(self.page.evaluate("picked"), ["a"])
        self.assertEqual(self.page.get_attribute("[role=treeitem] >> nth=0", "aria-selected"), "true")
        self.page.click(".k-tree-item >> nth=0")
        self.assertEqual(self.visible(), ["a", "b", "c"])

    def test_keyboard(self):
        self.page.focus(".k-tree")
        key = self.page.keyboard.press
        key("ArrowRight")  # open
        key("ArrowRight")  # first child
        self.assertEqual(self.page.evaluate(ACTIVE), "a1")
        key("ArrowLeft")  # parent
        self.assertEqual(self.page.evaluate(ACTIVE), "a")
        key("End")
        self.assertEqual(self.page.evaluate(ACTIVE), "c")
        key("Enter")
        self.assertEqual(self.page.evaluate("picked"), ["c"])
        key("Home")
        key("ArrowLeft")  # closes A
        self.assertEqual(self.visible(), ["a", "b", "c"])
        self.assertEqual(self.page.evaluate("t.querySelectorAll('[tabindex]').length"), 0)  # one tab stop: the tree itself

    def test_lazy_load_once(self):
        row = ".k-tree-item >> nth=1"
        self.page.click(row)
        self.page.wait_for_selector("[role=treeitem][aria-expanded=true]")
        self.assertEqual(self.visible(), ["a", "b", "b1", "c"])
        self.page.click(row)  # close
        self.page.click(row)  # reopen: no second load
        self.assertEqual(self.visible(), ["a", "b", "b1", "c"])
        self.assertEqual(self.page.evaluate("loads"), 1)

    def test_select_reveals_ancestors(self):
        self.page.evaluate("t.select('a2x')")
        self.assertEqual(self.visible(), ["a", "a1", "a2", "a2x", "b", "c"])

    def test_reveal_false_leaves_branches_shut(self):
        self.page.evaluate("""async () => {
          const kit = await import('/kit/kit.js');
          window.t = kit.tree([{ id: 'a', label: 'A', children: [{ id: 'a1', label: 'A1' }] }, { id: 'c', label: 'C' }], { reveal: false });
          document.body.replaceChildren(t);
          t.select('a1');
          t.setNodes([{ id: 'a', label: 'A', children: [{ id: 'a1', label: 'A1' }, { id: 'a2', label: 'A2' }] }, { id: 'c', label: 'C' }]);
        }""")
        self.assertEqual(self.visible(), ["a", "c"])
        self.assertEqual(self.page.evaluate(ACTIVE), "a")  # the hidden pick points at its visible parent
        self.page.evaluate("t.select('a1', true)")
        self.assertEqual(self.visible(), ["a", "a1", "a2", "c"])

    def test_indent_is_rem_so_scales_with_font_size(self):
        self.page.evaluate("t.expand('a'); t.expand('a2')")
        pad = "parseFloat(getComputedStyle(t.querySelectorAll('.k-tree-item')[3]).paddingInlineStart)"  # a2x, level 3
        before = self.page.evaluate(pad)
        self.page.evaluate("document.documentElement.style.fontSize = '150%'")
        self.assertAlmostEqual(self.page.evaluate(pad) / before, 1.5, delta=0.01)

    def test_collapse_moves_active_to_visible_ancestor(self):
        self.page.evaluate("t.expand('a'); t.select('a2x'); t.collapse('a')")
        self.assertEqual(self.visible(), ["a", "b", "c"])
        self.assertEqual(self.page.evaluate(ACTIVE), "a")


class BigTree(KitPage):
    """1,000 folders x 100 files, all open: 101,000 rows."""

    def setUp(self):
        super().setUp()
        self.page.evaluate(BIG)
        self.page.wait_for_selector("[role=treeitem]")

    def test_only_visible_rows_in_dom(self):
        self.assertLess(self.page.evaluate("t.querySelectorAll('[role=treeitem]').length"), 60)
        self.assertEqual(self.page.get_attribute("[role=treeitem] >> nth=1", "aria-setsize"), "100")

    def test_scroll_renders_far_window(self):
        self.page.evaluate("t.scrollTop = t.scrollHeight / 2")
        self.page.wait_for_function("[...t.querySelectorAll('[role=treeitem]')].some(r => r.style.getPropertyValue('--k-tree-i') > 40000)")
        self.assertLess(self.page.evaluate("t.querySelectorAll('[role=treeitem]').length"), 60)

    def test_end_key_reaches_last_row(self):
        self.page.focus(".k-tree")
        self.page.keyboard.press("End")
        self.assertEqual(self.page.evaluate(ACTIVE), "f99")
        self.page.keyboard.press("Home")
        self.assertEqual(self.page.evaluate(ACTIVE), "d0")

    def test_rows_fill_viewport_at_any_height_and_font_size(self):
        gap = """() => {
          const rows = [...t.querySelectorAll('[role=treeitem]')], sz = t.querySelector('.k-tree-sizer');
          const h = sz.getBoundingClientRect().height / +sz.style.getPropertyValue('--k-tree-n');
          const first = +rows[0].dataset.i, last = +rows.at(-1).dataset.i + 1;
          return [first * h - t.scrollTop, t.scrollTop + t.clientHeight - last * h]; // blank px above / below the rendered rows
        }"""
        for height in ("6rem", "40rem"):
            for size in ("60%", "100%", "200%"):
                self.page.evaluate(f"t.style.setProperty('--k-tree-h', '{height}'); document.documentElement.style.fontSize = '{size}'")
                for at in (0, 0.4, 1):
                    self.page.evaluate(f"t.scrollTop = (t.scrollHeight - t.clientHeight) * {at}")
                    self.page.evaluate("() => new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok)))")
                    above, below = self.page.evaluate(gap)
                    self.assertLessEqual(above, 1, (height, size, at))
                    self.assertLessEqual(below, 1, (height, size, at))

    def test_row_actions_and_ids(self):
        self.page.evaluate("""async () => {
          const kit = await import('/kit/kit.js');
          window.hits = 0;
          window.t2 = kit.tree([{ id: 'a', label: 'A' }], { onSelect: () => window.hits += 100,
            actions: (n) => [kit.iconBtn('flat sm', 'plus', 'Add', { onclick: () => window.hits++ })] });
          document.body.replaceChildren(t2);
        }""")
        self.page.wait_for_selector("[data-id=a] .k-tree-actions button")
        self.page.click("[data-id=a] .k-tree-actions button")
        self.assertEqual(self.page.evaluate("hits"), 1)

    def test_row_template_fixes_the_layout(self):
        self.page.evaluate("""async () => {
          const kit = await import('/kit/kit.js');
          const tpl = document.createElement('template');
          tpl.innerHTML = '<span data-slot="caret"></span><span class="k-tree-label" data-slot="label"></span><span class="k-tree-actions" data-slot="actions"></span>';
          window.t3 = kit.tree([{ id: 'a', label: 'A', children: [{ id: 'a1', label: 'A1' }] }], { row: tpl, expanded: ['a'],
            actions: (n) => (n.id === 'a' ? [kit.iconBtn('flat sm', 'plus', 'Add')] : []) });
          document.body.replaceChildren(t3);
        }""")
        self.page.wait_for_selector("[data-id=a1]")
        self.assertEqual(self.page.evaluate("t3.querySelectorAll('[data-id=a] .k-tree-actions button').length"), 1)
        self.assertEqual(self.page.evaluate("t3.querySelectorAll('[data-id=a1] .k-tree-actions').length"), 0)  # no actions: the slot is removed
        self.assertEqual(self.page.evaluate("t3.querySelector('[data-id=a1] .k-tree-label').textContent"), "A1")
        self.assertEqual(self.page.evaluate("t3.querySelectorAll('.k-tree-item svg').length"), 2)  # a caret and a plus; no icon slot, so no icon


if __name__ == "__main__":
    unittest.main()
