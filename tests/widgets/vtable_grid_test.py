"""vtable grid features: selection, keyboard, column resize, pinned columns + horizontal scroll, cell edit, zoom.

Run: cd tests && python3 -m unittest vtable_grid_test   (needs playwright; no Go needed)
"""
import unittest

from kitpage import KitPage

MOUNT = """async (extra) => {
  const kit = await import('/kit/kit.js');
  window.rows = Array.from({length: 100000}, (_, i) => ({ id: i, name: 'row ' + i, qty: i % 50, note: 'note ' + i }));
  window.log = { select: [], edit: [] };
  const cols = [
    { key: 'id', label: 'ID', num: true, width: 5 },
    { key: 'name', label: 'Name', width: 12, editable: true },
    { key: 'qty', label: 'Qty', num: true, width: 8, editable: true },
    { key: 'note', label: 'Note', width: 40 },
    { key: 'end', label: 'End', width: 40 },
  ];
  window.t = kit.vtable(cols, rows, { sortable: true, select: 'multi', pin: 2,
    onSelect: (r) => log.select.push(r.length),
    onEdit: (row, key, v, old) => { log.edit.push([key, v, old]); return v === 'reject' ? false : undefined; },
    ...extra });
  t.style.setProperty('--k-vtable-h', '20rem');
  document.body.replaceChildren(t);
}"""
W = "(i) => t.querySelectorAll('.k-vtable-th')[i].getBoundingClientRect().width"


class Grid(KitPage):
    def setUp(self):
        super().setUp()
        self.page.evaluate(MOUNT, {})
        self.page.wait_for_selector(".k-vtable-row")

    def sel(self):
        return self.page.evaluate("t.selected().map(r => r.id)")

    def row(self, i):
        return f'.k-vtable-row[data-i="{i}"]'

    # selection
    def test_click_selects_one_ctrl_toggles_shift_ranges(self):
        self.page.click(self.row(2) + " .k-vtable-cell >> nth=2")
        self.assertEqual(self.sel(), [2])
        self.page.click(self.row(4) + " .k-vtable-cell >> nth=2", modifiers=["ControlOrMeta"])
        self.assertEqual(self.sel(), [2, 4])
        self.page.click(self.row(6) + " .k-vtable-cell >> nth=2", modifiers=["Shift"])
        self.assertEqual(self.sel(), [4, 5, 6])  # range from the last anchor (4)
        self.assertEqual(self.page.get_attribute(self.row(5), "aria-selected"), "true")

    def test_checkbox_and_select_all_header(self):
        self.page.click(self.row(1) + " .k-check")
        self.page.click(self.row(3) + " .k-check")
        self.assertEqual(self.sel(), [1, 3])
        self.assertTrue(self.page.eval_on_selector(".k-vtable-head .k-check", "c => c.indeterminate"))
        self.page.click(".k-vtable-head .k-check")
        self.assertEqual(len(self.sel()), 100000)
        self.page.click(".k-vtable-head .k-check")
        self.assertEqual(self.sel(), [])

    def test_keyboard_navigation_and_selection(self):
        self.page.click(self.row(0) + " .k-vtable-cell >> nth=2")
        key = self.page.keyboard.press
        key("ArrowDown")
        key("ArrowDown")
        self.assertEqual(self.sel(), [2])
        key("Shift+ArrowDown")
        self.assertEqual(self.sel(), [2, 3])
        key("Space")  # toggles the active row off
        self.assertEqual(self.sel(), [2])
        key("Control+End")
        self.page.wait_for_timeout(120)
        self.assertEqual(self.page.evaluate("document.querySelector('.k-vtable-active').parentElement.dataset.i"), "99999")
        key("Control+a")
        self.assertEqual(len(self.sel()), 100000)

    # resize
    def test_resize_by_drag_and_keyboard_in_rem(self):
        before = self.page.evaluate("t.columnWidths()")[1:]  # [0] is the checkbox column
        box = self.page.locator(".k-vtable-grip").nth(1).bounding_box()  # Name grip
        self.page.mouse.move(box["x"] + 2, box["y"] + 4)
        self.page.mouse.down()
        self.page.mouse.move(box["x"] + 2 + 64, box["y"] + 4, steps=4)
        self.page.mouse.up()
        after = self.page.evaluate("t.columnWidths()")[1:]
        self.assertAlmostEqual(after[1] - before[1], 4, delta=0.2)  # 64px at 16px/rem
        self.assertEqual(self.sel(), [])  # a drag never sorts or selects
        self.page.focus(".k-vtable-grip >> nth=1")
        self.page.keyboard.press("ArrowRight")
        self.assertAlmostEqual(self.page.evaluate("t.columnWidths()")[2], after[1] + 1, delta=0.05)

    def test_resized_widths_scale_with_zoom(self):
        self.page.evaluate("document.documentElement.style.fontSize = '150%'")
        self.page.wait_for_timeout(100)
        self.assertAlmostEqual(self.page.evaluate(W, 2), 12 * 24, delta=1)  # 12rem at 24px/rem

    # pin + horizontal scroll
    def test_pinned_columns_stay_while_scrolling_sideways(self):
        left = "document.querySelector('.k-vtable-row .k-vtable-cell:nth-child(%d)').getBoundingClientRect().left"
        before = [self.page.evaluate(left % n) for n in (1, 2, 3, 4)]
        self.page.evaluate("t.querySelector('.k-vtable-body').scrollLeft = 300")
        self.page.wait_for_timeout(100)
        after = [self.page.evaluate(left % n) for n in (1, 2, 3, 4)]
        self.assertAlmostEqual(after[0], before[0], delta=0.5)  
        self.assertAlmostEqual(after[1], before[1], delta=0.5)
        self.assertAlmostEqual(after[2], before[2], delta=0.5)  # pin: 2 data columns + the checkbox column
        self.assertLess(after[3], before[3] - 100)  # the fourth column (not pinned) scrolled away
        self.assertGreater(self.page.evaluate("t.querySelector('.k-vtable-body').scrollWidth"), 900)

    def test_rtl_pins_from_the_right_and_drag_left_widens(self):
        self.page.evaluate("document.documentElement.dir = 'rtl'")
        self.page.wait_for_timeout(50)
        right = "document.querySelector('.k-vtable-row .k-vtable-cell:nth-child(%d)').getBoundingClientRect().right"
        before = [self.page.evaluate(right % n) for n in (2, 4)]
        self.page.evaluate("t.querySelector('.k-vtable-body').scrollLeft = -300")
        self.page.wait_for_timeout(100)
        after = [self.page.evaluate(right % n) for n in (2, 4)]
        self.assertAlmostEqual(after[0], before[0], delta=0.5)  # pinned column stays on the right
        self.assertGreater(after[1], before[1] + 100)  # unpinned column scrolled away to the right
        self.page.evaluate("t.querySelector('.k-vtable-body').scrollLeft = 0")
        w0 = self.page.evaluate("t.columnWidths()")[2]
        box = self.page.locator(".k-vtable-grip").nth(1).bounding_box()
        self.page.mouse.move(box["x"] + 2, box["y"] + 4)
        self.page.mouse.down()
        self.page.mouse.move(box["x"] + 2 - 64, box["y"] + 4, steps=4)
        self.page.mouse.up()
        self.assertAlmostEqual(self.page.evaluate("t.columnWidths()")[2] - w0, 4, delta=0.2)

    # edit
    def test_edit_commit_cancel_and_validate(self):
        cell = self.row(3) + " .k-vtable-cell >> nth=2"  # Name column
        self.page.dblclick(cell)
        self.page.fill(".k-vtable-editor", "renamed")
        self.page.keyboard.press("Enter")
        self.assertEqual(self.page.evaluate("rows[3].name"), "renamed")
        self.assertEqual(self.page.inner_text(cell), "renamed")
        self.assertEqual(self.page.evaluate("log.edit"), [["name", "renamed", "row 3"]])
        self.page.dblclick(cell)
        self.page.fill(".k-vtable-editor", "nope")
        self.page.keyboard.press("Escape")
        self.assertEqual(self.page.evaluate("rows[3].name"), "renamed")
        self.page.dblclick(cell)
        self.page.fill(".k-vtable-editor", "reject")
        self.page.keyboard.press("Enter")
        self.assertEqual(self.page.evaluate("rows[3].name"), "renamed")  # onEdit returned false

    def test_numeric_column_rejects_text_and_enter_key_edits(self):
        self.page.click(self.row(5) + " .k-vtable-cell >> nth=3")  # Qty
        self.page.keyboard.press("Enter")
        self.page.fill(".k-vtable-editor", "abc")
        self.page.keyboard.press("Enter")
        self.assertEqual(self.page.evaluate("rows[5].qty"), 5)
        self.page.keyboard.press("F2")
        self.page.fill(".k-vtable-editor", "42")
        self.page.keyboard.press("Enter")
        self.assertEqual(self.page.evaluate("rows[5].qty"), 42)
        self.assertEqual(self.page.evaluate("typeof rows[5].qty"), "number")

    def test_non_editable_column_does_not_open_editor(self):
        self.page.dblclick(self.row(1) + " .k-vtable-cell >> nth=4")  # Note
        self.assertEqual(self.page.locator(".k-vtable-editor").count(), 0)

    def test_single_select_mode_has_no_checkbox_column(self):
        self.page.evaluate(MOUNT, {"select": "single"})
        self.page.wait_for_selector(".k-vtable-row")
        self.assertEqual(self.page.locator(".k-check").count(), 0)
        self.page.click(self.row(2) + " .k-vtable-cell >> nth=1")
        self.page.click(self.row(4) + " .k-vtable-cell >> nth=1", modifiers=["ControlOrMeta"])
        self.assertEqual(self.sel(), [4])

    def test_empty_set_rows_clears_dom_and_filtered_header_syncs(self):
        # select two rows, then filter to rows that exclude them -> header checkbox must be unchecked & not indeterminate
        self.page.click(self.row(1) + " .k-check")
        self.page.click(self.row(2) + " .k-check")
        self.page.evaluate("t.setRows([{ id: 99, name: 'only', qty: 1, note: '', end: '' }])")
        self.assertEqual(self.page.locator(".k-vtable-row").count(), 1)
        self.assertFalse(self.page.eval_on_selector(".k-vtable-head .k-check", "c => c.checked"))
        self.assertFalse(self.page.eval_on_selector(".k-vtable-head .k-check", "c => c.indeterminate"))
        # empty setRows([]) must remove all rows from DOM and allow Ctrl+A / Select All safely
        self.page.evaluate("t.setRows([])")
        self.assertEqual(self.page.locator(".k-vtable-row").count(), 0)
        self.page.click(".k-vtable-head .k-check")
        self.page.focus(".k-vtable-body")
        self.page.keyboard.press("Control+a")
        self.assertEqual(self.sel(), [])

    def test_edit_blur_does_not_steal_focus_from_external_input(self):
        self.page.evaluate("const inp = document.createElement('input'); inp.id = 'ext'; document.body.prepend(inp);")
        cell = self.row(1) + " .k-vtable-cell >> nth=2"
        self.page.dblclick(cell)
        self.page.fill(".k-vtable-editor", "edited")
        self.page.click("#ext")
        self.assertEqual(self.page.evaluate("rows[1].name"), "edited")
        self.assertEqual(self.page.evaluate("document.activeElement.id"), "ext")


if __name__ == "__main__":
    unittest.main()
