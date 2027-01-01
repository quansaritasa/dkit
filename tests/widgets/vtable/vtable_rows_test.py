"""vtable nested rows (children) and pinned rows (pinTop / pinBottom).

Run: python3 -m unittest discover -s tests -p "vtable_rows_test.py"   (needs playwright)
"""
import unittest

from kitpage import KitPage

MOUNT = """async ([opts]) => {
  const kit = await import('/kit/kit.js');
  const kids = (p, n) => Array.from({ length: n }, (_, i) => ({ id: p + '.' + i, n: i }));
  const rows = Array.from({ length: 50 }, (_, i) => ({ id: 'r' + i, n: i, kids: kids('r' + i, 3).map((k, j) => j ? k : { ...k, kids: kids(k.id, 2) }) }));
  const o = { rowKey: (r) => r.id, children: (r) => r.kids, ...Function('return ' + opts)() };
  const t = kit.vtable([{ key: 'id', label: 'ID' }, { key: 'n', label: 'N', num: true }], rows, o);
  t.style.setProperty('--k-vtable-h', '20rem');
  t.addEventListener('toggle', (e) => { window.toggled = [e.detail.row.id, e.detail.open]; });
  document.body.replaceChildren(t);
  window.t = t;
}"""
IDS = "() => [...t.querySelectorAll('.k-vtable-sizer .k-vtable-row')].sort((a, b) => a.dataset.i - b.dataset.i).map((r) => r.querySelector('.k-vtable-cell:nth-last-child(2)').textContent)"


class Base(KitPage):
    OPTS = "({})"

    def setUp(self):
        super().setUp()
        self.page.evaluate(MOUNT, [self.OPTS])
        self.page.wait_for_selector(".k-vtable-sizer .k-vtable-row")

    def ids(self):
        return self.page.evaluate(IDS)

    def row(self, i):
        return f'.k-vtable-sizer .k-vtable-row[data-i="{i}"]'


class Nested(Base):
    OPTS = "({ select: 'multi', sortable: true, expanded: ['r1'] })"

    def test_treegrid_levels_and_start_open(self):
        self.assertEqual(self.page.get_attribute(".k-vtable", "role"), "treegrid")
        self.assertEqual(self.ids()[:6], ["r0", "r1", "r1.0", "r1.1", "r1.2", "r2"])
        r = self.row(2)
        self.assertEqual([self.page.get_attribute(r, a) for a in ("aria-level", "aria-posinset", "aria-setsize", "aria-expanded")], ["2", "1", "3", "false"])
        self.assertIsNone(self.page.get_attribute(self.row(3), "aria-expanded"))  # a leaf

    def test_toggle_click_opens_without_selecting(self):
        self.page.click(self.row(0) + " .k-vtable-toggle")
        self.assertEqual(self.ids()[:3], ["r0", "r0.0", "r0.1"])
        self.assertEqual(self.page.get_attribute(self.row(0), "aria-expanded"), "true")
        self.assertEqual(self.page.get_attribute(self.row(0), "aria-selected"), "false")
        self.assertEqual(self.page.evaluate("window.toggled"), ["r0", True])

    def test_keys_open_fold_and_go_to_parent(self):
        body = ".k-vtable-body"
        self.page.focus(body)
        self.page.press(body, "ArrowRight")  # off the checkbox column onto the toggle column
        self.page.press(body, "ArrowRight")  # opens r0
        self.assertEqual(self.ids()[1], "r0.0")
        self.page.press(body, "ArrowDown")
        self.page.press(body, "ArrowLeft")  # child: to the parent
        self.assertEqual(self.page.evaluate("t.selected().map((r) => r.id)"), ["r0"])
        self.page.press(body, "ArrowLeft")  # parent: folds
        self.assertEqual(self.ids()[:2], ["r0", "r1"])
        self.assertEqual(self.page.evaluate("window.toggled"), ["r0", False])

    def test_folded_rows_stay_selected(self):
        self.page.click(self.row(3) + " .k-check")  # r1.1
        self.page.click(self.row(1) + " .k-vtable-toggle")  # fold r1
        self.assertEqual(self.page.evaluate("t.value.map((r) => r.id)"), ["r1.1"])

    def test_sort_keeps_children_under_parent(self):
        self.page.click(".k-vtable-th[aria-sort] >> nth=1")  # N descending
        self.assertEqual(self.ids()[:6], ["r49", "r48", "r47", "r46", "r45", "r44"])
        self.page.evaluate("t.scrollToIndex(48)")
        self.page.wait_for_timeout(100)
        ids = self.ids()
        k = ids.index("r1")
        self.assertEqual(ids[k:k + 5], ["r1", "r1.2", "r1.1", "r1.0", "r0"])

    def test_expand_and_collapse_methods_fire_nothing(self):
        self.page.evaluate("t.expand('r0'); t.expand('r0.0')")
        self.assertEqual(self.ids()[:4], ["r0", "r0.0", "r0.0.0", "r0.0.1"])
        self.page.evaluate("t.collapse('r0')")
        self.assertEqual(self.ids()[:2], ["r0", "r1"])
        self.assertIsNone(self.page.evaluate("window.toggled ?? null"))

    def test_methods_keep_the_active_row(self):
        self.page.click(self.row(5) + " .k-vtable-cell >> nth=1")  # r2, below the open r1
        self.page.evaluate("t.collapse('r1')")
        act = ".k-vtable-sizer .k-vtable-active"
        self.assertEqual(self.page.inner_text(act), "r2")  # same row, now at index 2
        self.page.click(self.row(1) + " .k-vtable-cell >> nth=1")  # r1
        self.page.evaluate("t.expand('r1')")
        self.page.click(self.row(3) + " .k-vtable-cell >> nth=1")  # r1.1
        self.page.evaluate("t.collapse('r1')")
        self.assertEqual(self.page.inner_text(act), "r1")  # folded away: its parent

    def test_many_rows_stay_virtual(self):
        self.page.evaluate("t.setRows(Array.from({ length: 20000 }, (_, i) => ({ id: 'x' + i, n: i, kids: [{ id: 'x' + i + '.0', n: 0 }] })))")
        self.page.evaluate("t.setRows(t.rows)")
        self.assertLess(len(self.ids()), 60)
        self.assertEqual(self.page.get_attribute(".k-vtable", "aria-rowcount"), "20001")


class Pinned(Base):
    OPTS = "({ children: null, select: 'single', pin: 1, pinTop: [{ id: 'top', n: 1 }], pinBottom: [{ id: 'sum', n: 99 }] })"

    def box(self, sel):
        return self.page.evaluate(f"(() => {{ const q = document.querySelector({sel!r}).getBoundingClientRect(); return [q.top, q.bottom]; }})()")

    def test_pinned_rows_stay_put_on_scroll(self):
        before = self.box(".k-vtable-pinned-top .k-vtable-row"), self.box(".k-vtable-pinned-bottom .k-vtable-row")
        self.page.evaluate("t.scrollToIndex(30)")
        self.page.wait_for_timeout(100)
        after = self.box(".k-vtable-pinned-top .k-vtable-row"), self.box(".k-vtable-pinned-bottom .k-vtable-row")
        self.assertEqual(before, after)
        body = self.box(".k-vtable-body")
        self.assertAlmostEqual(after[1][1], body[1], delta=20)  # bottom row at the bottom edge (scrollbar allowed)

    def test_aria_counts_and_cells(self):
        self.assertEqual(self.page.get_attribute(".k-vtable", "aria-rowcount"), "53")
        self.assertEqual(self.page.get_attribute(".k-vtable-pinned-top .k-vtable-row", "aria-rowindex"), "2")
        self.assertEqual(self.page.get_attribute(self.row(0), "aria-rowindex"), "3")
        self.assertEqual(self.page.get_attribute(".k-vtable-pinned-bottom .k-vtable-row", "aria-rowindex"), "53")
        self.assertEqual(self.page.inner_text(".k-vtable-pinned-bottom .k-vtable-cell.k-vtable-pin"), "sum")

    def test_set_pinned_and_click_does_nothing(self):
        self.page.evaluate("t.setPinned({ top: [] })")
        self.assertTrue(self.page.is_hidden(".k-vtable-pinned-top"))
        self.assertEqual(self.page.get_attribute(".k-vtable", "aria-rowcount"), "52")
        self.page.click(".k-vtable-pinned-bottom .k-vtable-row")
        self.assertEqual(self.page.locator('.k-vtable-row[aria-selected="true"]').count(), 0)
        self.assertEqual(self.page.locator(".k-vtable-pinned .k-vtable-active, .k-vtable-pinned .k-check").count(), 0)

    def test_keyboard_keeps_active_row_above_bottom_pin(self):
        self.page.focus(".k-vtable-body")
        for _ in range(12):
            self.page.keyboard.press("ArrowDown")
        act = self.box(".k-vtable-active")
        pin = self.box(".k-vtable-pinned-bottom .k-vtable-row")
        self.assertLessEqual(act[1], pin[0] + 1)


if __name__ == "__main__":
    unittest.main()
