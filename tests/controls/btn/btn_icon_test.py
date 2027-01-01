"""A [data-icon] placeholder inside .k-btn, filled with kit.icon(), must centre the glyph vertically.

    python3 -m unittest discover -s tests -p "btn_icon_test.py"
"""
import unittest

from kitpage import KitPage

SIZES = ["k-btn-xs", "k-btn-sm", "", "k-btn-lg"]  # "" is the default size, md
STYLES = ["k-btn-flat", "k-btn-outline k-btn-primary", "k-btn-primary"]
OFFSETS = """async ({ sizes, styles }) => {
  const kit = await import('/kit/kit.js');
  document.body.innerHTML = '';
  const out = [];
  for (const size of sizes) for (const style of styles) for (const mode of ['placeholder', 'direct']) {
    const b = document.createElement('button');
    b.className = ['k-btn', style, size].join(' ').replace(/ +/g, ' ').trim();
    if (mode === 'placeholder') b.innerHTML = '<span>Label</span><span data-icon="caret"></span>';
    else b.innerHTML = '<span>Label</span>';
    document.body.append(b);
    if (mode === 'placeholder') b.querySelector('[data-icon]').prepend(kit.icon('caret'));
    else b.append(kit.icon('caret'));
    const g = b.querySelector('svg').getBoundingClientRect(), r = b.getBoundingClientRect();
    out.push([mode + ' ' + b.className, (g.top + g.height / 2) - (r.top + r.height / 2)]);
  }
  return out;
}"""


class BtnIconPlaceholder(KitPage):
    def test_icon_is_vertically_centred(self):
        for name, offset in self.page.evaluate(OFFSETS, {"sizes": SIZES, "styles": STYLES}):
            with self.subTest(button=name):
                self.assertLessEqual(abs(offset), 0.5, "glyph centre is %.2fpx off the button centre" % offset)


if __name__ == "__main__":
    unittest.main()
