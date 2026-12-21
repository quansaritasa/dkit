"""decisiontree: renders nested rows, add / remove / collapse, value() round trip, onChange, maxDepth.

Run: cd tests && python3 -m unittest dtree_test   (needs playwright; no Go needed)
"""
import unittest

from kitpage import KitPage

MOUNT = """async () => {
  const kit = await import('/kit/kit.js');
  window.changes = 0;
  window.t = kit.decisiontree(
    [{ label: 'dirty', text: 'cote', children: [{ label: 'clean', text: 'rfc' }] }, { label: 'fail', text: 'fix' }],
    { maxDepth: 2, onChange: () => changes++ });
  document.body.replaceChildren(t);
}"""
SHAPE = "(n) => n.map(function f(x) { return x.label + ':' + x.text + '[' + x.children.map(f).join(',') + ']' })"

class DecisionTree(KitPage):
    def setUp(self):
        super().setUp()
        self.page.evaluate(MOUNT)
        self.page.wait_for_selector(".k-dtree-node")

    def shape(self):
        return self.page.evaluate("t => (" + SHAPE + ")(t.value())", self.page.query_selector(".k-dtree"))

    def test_value_round_trip_and_set_nodes_is_silent(self):
        self.assertEqual(self.shape(), ["dirty:cote[clean:rfc[]]", "fail:fix[]"])
        self.page.evaluate("t.setNodes([{ label: 'x', text: 'y' }])")
        self.assertEqual(self.shape(), ["x:y[]"])
        self.assertEqual(self.page.evaluate("changes"), 0)

    def test_edit_fires_on_change(self):
        self.page.fill(".k-dtree-when >> nth=0", "dirty tree")
        self.assertEqual(self.page.evaluate("changes"), 1)
        self.assertEqual(self.shape()[0], "dirty tree:cote[clean:rfc[]]")

    def test_add_top_branch_and_child(self):
        self.page.click(".k-dtree-add")
        self.assertEqual(self.page.evaluate("document.activeElement.className"), "k-input k-dtree-when")
        self.assertEqual(len(self.shape()), 3)
        self.page.click(".k-dtree-node >> nth=2 >> [aria-label='Add branch below']")  # the "fail" row
        self.assertEqual(self.shape()[1], "fail:fix[:[]]")

    def test_remove_branch(self):
        self.page.click(".k-dtree-node >> nth=0 >> [aria-label=Remove]")  # takes its child along
        self.assertEqual(self.shape(), ["fail:fix[]"])

    def test_collapse_hides_branches(self):
        toggle = ".k-dtree-toggle >> nth=0"
        self.assertEqual(self.page.get_attribute(toggle, "aria-expanded"), "true")
        self.page.click(toggle)
        self.assertFalse(self.page.is_visible(".k-dtree-when >> nth=1"))
        self.assertEqual(self.page.get_attribute(toggle, "aria-expanded"), "false")
        self.assertIsNotNone(self.page.get_attribute(".k-dtree-toggle >> nth=2", "data-leaf"))  # "fail" has none

    def test_max_depth_hides_add_on_last_level(self):
        self.assertTrue(self.page.is_hidden(".k-dtree-node >> nth=1 >> [aria-label='Add branch below']"))

FIELDS = """async () => {
  const kit = await import('/kit/kit.js');
  window.changes = 0;
  window.t = kit.decisiontree(
    [{ id: 's1', name: 'dirty', find: 'uncommitted', text: 'cote', children: [] }],
    { fields: [{ key: 'name', label: 'State' }, { key: 'find', label: 'Search', hint: 'phrases' }, { key: 'text', label: 'Reply', grow: 3 }], onChange: () => changes++ });
  document.body.replaceChildren(t);
}"""

class DecisionTreeFields(KitPage):
    def setUp(self):
        super().setUp()
        self.page.evaluate(FIELDS)
        self.page.wait_for_selector(".k-dtree-node")

    def test_one_captioned_input_per_field(self):
        caps = self.page.eval_on_selector_all(".k-dtree-node >> nth=0 >> .k-dtree-cap", "c => c.map(x => x.textContent)")
        self.assertEqual(caps, ["State", "Search", "Reply"])
        self.assertEqual(self.page.get_attribute(".k-dtree-field >> nth=1", "title"), "phrases")

    def test_value_keeps_other_props_and_reads_each_field(self):
        self.page.fill(".k-dtree-f-find", "dirty tree")
        v = self.page.evaluate("t.value()")
        self.assertEqual(v, [{"id": "s1", "name": "dirty", "find": "dirty tree", "text": "cote", "children": []}])
        self.assertEqual(self.page.evaluate("changes"), 1)

    def test_add_focuses_the_first_field(self):
        self.page.click(".k-dtree-add")
        self.assertIn("k-dtree-f-name", self.page.evaluate("document.activeElement.className"))
        self.assertEqual(self.page.evaluate("t.value()[1]"), {"name": "", "find": "", "text": "", "children": []})

if __name__ == "__main__":
    unittest.main()
