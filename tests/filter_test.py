"""filter: pills toggle, footer chips mirror the selection, collapse "+N more", Clear all.

Run: cd tests && python3 -m unittest filter_test   (needs playwright; no Go needed)
"""
import unittest

from kitpage import KitPage

MOUNT = """async () => {
  window.kit = await import('/kit/kit.js');
  window.seen = [];
  window.f = kit.filter({
    groups: [
      { id: 'p', label: 'Progress', options: [{ label: 'Finished', value: 'f', color: 'green' }, 'Unfinished'] },
      { id: 's', label: 'Sprint', options: ['S1', 'S2', 'S3', 'S4'], collapse: 2 },
    ],
    onChange: (v) => seen.push(v),
  });
  document.body.append(f);
}"""


class Filter(KitPage):
    def setUp(self):
        super().setUp()
        self.page.evaluate(MOUNT)

    def test_pill_adds_chip_and_removes(self):
        p = self.page
        p.click(".k-filter-pill:has-text('Unfinished')")
        self.assertEqual(p.evaluate("f.value"), {"p": ["Unfinished"]})
        self.assertEqual(p.locator(".k-filter-chips .k-chip").count(), 1)
        p.click(".k-filter-chips .k-chip-remove")
        self.assertEqual(p.evaluate("f.value"), {})
        self.assertEqual(p.locator(".k-filter-chips .k-chip").count(), 0)

    def test_collapse_and_more(self):
        p = self.page
        self.assertEqual(p.locator(".k-filter-more").inner_text(), "+2 more")
        p.click(".k-filter-more")
        self.assertEqual(p.locator(".k-filter-row:nth-child(2) .k-filter-pill").count(), 4)

    def test_clear_all(self):
        p = self.page
        p.click(".k-filter-pill:has-text('S1')")
        p.click(".k-filter-pill:has-text('Finished')")
        p.click("text=Clear all")
        self.assertEqual(p.evaluate("f.value"), {})
        self.assertEqual(p.evaluate("seen[seen.length-1]"), {})


if __name__ == "__main__":
    unittest.main()
