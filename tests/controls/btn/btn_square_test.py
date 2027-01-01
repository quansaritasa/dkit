"""Square and circle buttons stay square in a crowded flex row: they must not shrink to a sliver around their icon.

    python3 -m unittest discover -s tests -p "btn_square_test.py"
"""
import unittest

from kitpage import KitPage

SHAPES = ["k-btn-square", "k-btn-circle"]
SIZES = ["k-btn-sm", "", "k-btn-lg"]


class BtnSquare(KitPage):
    def test_square_in_crowded_row(self):
        boxes = self.page.evaluate("""async ({ shapes, sizes }) => {
          const kit = await import('/kit/kit.js');
          const row = document.createElement('div');
          row.style.cssText = 'display:flex;width:12rem';
          document.body.append(row);
          const out = [];
          for (const shape of shapes) for (const size of sizes) {
            row.innerHTML = '<select class="k-select" style="width:20rem"></select>';
            const b = document.createElement('button');
            b.className = ['k-btn k-btn-flat', shape, size].join(' ').trim();
            b.append(kit.icon('moon'));
            row.append(b);
            const r = b.getBoundingClientRect();
            out.push([b.className, r.width, r.height]);
          }
          return out;
        }""", {"shapes": SHAPES, "sizes": SIZES})
        for name, w, h in boxes:
            with self.subTest(name):
                self.assertAlmostEqual(w, h, delta=0.5)


if __name__ == "__main__":
    unittest.main()
