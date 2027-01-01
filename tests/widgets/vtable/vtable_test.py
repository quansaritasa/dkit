"""vtable: 100k rows stay virtualized, sort works, zoom / root font-size keeps rows aligned and the top row anchored.

Run: cd tests && python3 -m unittest vtable_test   (needs playwright; no Go needed)
"""
import unittest

from kitpage import KitPage

MOUNT = """async () => {
  const kit = await import('/kit/kit.js');
  const rows = Array.from({length: 100000}, (_, i) => ({ id: i, name: 'row ' + i }));
  const t = kit.vtable([{ key: 'id', label: 'ID', num: true }, { key: 'name', label: 'Name' }], rows, { sortable: true });
  t.style.setProperty('--k-vtable-h', '20rem');
  document.body.replaceChildren(t);
  window.t = t;
}"""
# [index, top offset in px, height in px] of every rendered row, plus the scroller's scrollTop
ROWS = """() => {
  const b = t.querySelector('.k-vtable-body');
  return { st: b.scrollTop, rows: [...t.querySelectorAll('.k-vtable-row')].map(r => { const q = r.getBoundingClientRect(); return [+r.dataset.i, q.top, q.height]; }) };
}"""


class VTable(KitPage):
    def setUp(self):
        super().setUp()
        self.page.evaluate(MOUNT)
        self.page.wait_for_selector(".k-vtable-row")

    def info(self):
        self.page.wait_for_timeout(120)
        return self.page.evaluate(ROWS)

    def test_only_visible_rows_in_dom(self):
        self.assertLess(len(self.info()["rows"]), 60)

    def test_scroll_to_end_renders_last_row(self):
        self.page.evaluate("t.scrollToIndex(99999)")
        idx = [r[0] for r in self.info()["rows"]]
        self.assertEqual(max(idx), 99999)

    def test_sort_cycle(self):
        head = ".k-vtable-th[aria-sort] >> nth=0"
        for sort, first in (("descending", "99999"), ("ascending", "0"), ("none", "0")):
            self.page.click(head)
            self.assertEqual(self.page.get_attribute(head, "aria-sort"), sort)
            self.assertEqual(self.page.inner_text(".k-vtable-row >> nth=0").split()[0], first, sort)

    def test_rows_contiguous_after_font_size_and_viewport_change(self):
        self.page.evaluate("t.scrollToIndex(50000)")
        before = self.info()
        top = before["st"] / (before["rows"][0][2])
        for size, vw in (("150%", 600), ("75%", 1200), ("100%", 900)):
            self.page.evaluate(f"document.documentElement.style.fontSize = '{size}'")
            self.page.set_viewport_size({"width": vw, "height": 700})
            now = self.info()
            h = now["rows"][0][2]
            for (_, y0, _), (_, y1, _) in zip(now["rows"], now["rows"][1:]):
                self.assertAlmostEqual(y1 - y0, h, delta=0.05)  # no gaps or overlap
            self.assertAlmostEqual(now["st"] / h, top, delta=1.0)  # same row still at the top
        self.assertAlmostEqual(self.info()["rows"][0][2], before["rows"][0][2], delta=0.05)


if __name__ == "__main__":
    unittest.main()
