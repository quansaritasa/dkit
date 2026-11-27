"""tree: ARIA roles, click and keyboard navigation, lazy children, selection reveal, zoom-safe indent.

Run: cd tests && python3 -m unittest tree_test   (needs playwright; no Go needed)
"""
import unittest

from kitpage import KitPage

MOUNT = """async () => {
  const kit = await import('/kit/kit.js');
  window.picked = [];
  const nodes = [
    { id: 'a', label: 'A', children: [{ id: 'a1', label: 'A1' }, { id: 'a2', label: 'A2', children: [{ id: 'a2x', label: 'A2X' }] }] },
    { id: 'b', label: 'B', lazy: true },
    { id: 'c', label: 'C' },
  ];
  window.t = kit.tree(nodes, {
    load: (n) => new Promise((ok) => setTimeout(() => ok([{ id: n.id + '1', label: n.label + '1' }]), 50)),
    onSelect: (n) => picked.push(n.id),
  });
  document.body.replaceChildren(t);
}"""
VISIBLE = "[...t.querySelectorAll('[role=treeitem]')].filter(li => !li.parentElement.closest('[role=group][hidden]')).map(li => li._n.id)"
ACTIVE = "document.activeElement._n.id"


class Tree(KitPage):
    def setUp(self):
        super().setUp()
        self.page.evaluate(MOUNT)
        self.page.wait_for_selector(".k-tree-item")

    def visible(self):
        return self.page.evaluate(VISIBLE)

    def test_roles_and_collapsed_start(self):
        self.assertEqual(self.page.get_attribute(".k-tree", "role"), "tree")
        self.assertEqual(self.visible(), ["a", "b", "c"])
        self.assertEqual(self.page.get_attribute("[role=treeitem] >> nth=0", "aria-expanded"), "false")
        self.assertIsNone(self.page.get_attribute(".k-tree > li:nth-child(3)", "aria-expanded"))  # leaf c

    def test_click_toggles_and_selects(self):
        self.page.click(".k-tree-row >> nth=0")
        self.assertEqual(self.visible(), ["a", "a1", "a2", "b", "c"])
        self.assertEqual(self.page.evaluate("picked"), ["a"])
        self.assertEqual(self.page.get_attribute("[role=treeitem] >> nth=0", "aria-selected"), "true")
        self.page.click(".k-tree-row >> nth=0")
        self.assertEqual(self.visible(), ["a", "b", "c"])

    def test_keyboard(self):
        self.page.focus("[role=treeitem] >> nth=0")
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
        self.assertEqual(self.page.evaluate("t.querySelectorAll('[tabindex=\"0\"]').length"), 1)  # roving tabindex

    def test_lazy_load_once(self):
        self.page.click(".k-tree > li:nth-child(2) > .k-tree-row")
        self.page.wait_for_selector("[role=treeitem][aria-expanded=true]")
        self.assertEqual(self.visible(), ["a", "b", "b1", "c"])
        self.page.click(".k-tree > li:nth-child(2) > .k-tree-row")  # close
        self.page.click(".k-tree > li:nth-child(2) > .k-tree-row")  # reopen: no second load
        self.assertEqual(self.page.evaluate("t.querySelectorAll('[role=treeitem]').length"), 7)

    def test_select_reveals_ancestors(self):
        self.page.evaluate("t.select('a2x')")
        self.assertEqual(self.visible(), ["a", "a1", "a2", "a2x", "b", "c"])

    def test_indent_is_rem_so_scales_with_font_size(self):
        self.page.evaluate("t.expand('a'); t.expand('a2')")
        pad = "parseFloat(getComputedStyle(t.querySelectorAll('.k-tree-row')[3]).paddingInlineStart)"  # a2x, level 3
        before = self.page.evaluate(pad)
        self.page.evaluate("document.documentElement.style.fontSize = '150%'")
        self.assertAlmostEqual(self.page.evaluate(pad) / before, 1.5, delta=0.01)


if __name__ == "__main__":
    unittest.main()
