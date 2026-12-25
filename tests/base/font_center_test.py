"""Control labels must sit in the vertical middle, drawn with the font the kit ships.
Measured at ten times the root size, so whole-pixel rounding does not hide or invent an offset.

    python3 -m unittest discover -s tests -p "font_center_test.py"
"""
import unittest

from kitpage import KitPage

OFFSETS = """async () => {
  document.documentElement.style.fontSize = '1000%';
  const label = '<span>H<i style="display:inline-block"></i></span>';
  const buttons = ['k-btn k-btn-xs', 'k-btn k-btn-sm', 'k-btn', 'k-btn k-btn-lg', 'k-btn k-btn-xl', 'k-seg-item', 'k-tab', 'k-calendar-day'];
  const others = ['k-badge', 'k-chip', 'k-status', 'k-input-addon', 'k-menu-item', 'k-menu-head', 'k-card-head', 'k-win-head', 'k-sidebar-head', 'k-sidenav-item', 'k-sidenav-caption', 'k-shortcuts-row'];
  document.body.innerHTML = buttons.map(c => `<button class="${c}">${label}</button>`).join('') +
    others.map(c => `<div style="display:flex;align-items:flex-start"><span class="${c}">${label}</span></div>`).join('');
  await document.fonts.load('500 1em k-inter');
  await document.fonts.ready;
  return [...document.querySelectorAll('i')].map(i => {
    const text = i.parentElement, b = text.parentElement, s = getComputedStyle(text);
    const ctx = document.createElement('canvas').getContext('2d');
    ctx.font = `${s.fontWeight} ${s.fontSize} ${s.fontFamily}`;
    const cap = ctx.measureText('H').actualBoundingBoxAscent;
    const baseline = i.getBoundingClientRect().bottom;
    const box = b.getBoundingClientRect();
    return [b.className, (baseline - cap / 2 - (box.top + box.height / 2)) / parseFloat(s.fontSize)];
  });
}"""


class FontCenter(KitPage):
    def test_bundled_font_loads(self):
        loaded = self.page.evaluate("async () => (await document.fonts.load('1em k-inter')).map(f => f.status)")
        self.assertEqual(loaded, ["loaded"])

    def test_control_capitals_are_centred(self):
        for name, offset in self.page.evaluate(OFFSETS):
            with self.subTest(control=name):
                self.assertLess(abs(offset), 0.02, "capitals are off centre by %.3fem" % offset)
    def test_single_line_controls_use_normal_line_height(self):
        """At real size a fixed line-height leaves a fractional half-leading Blink floors; the 10x test above hides it."""
        got = self.page.evaluate("""() => {
          const cls = ['k-menu-item', 'k-menu-head', 'k-menu-title', 'k-card-head', 'k-win-head', 'k-sidebar-head', 'k-sidenav-item', 'k-sidenav-caption', 'k-shortcuts-row', 'k-btn', 'k-tab',
            'k-badge', 'k-chip', 'k-status', 'k-input-addon', 'k-seg-item', 'k-calendar-day', 'k-input', 'k-select', 'k-combobox', 'k-meter', 'k-step'];
          const host = document.createElement('div');
          host.innerHTML = '<details class="k-accordion"><summary>S</summary></details><table class="k-table"><tr><th>T</th></tr></table>';
          document.body.append(host);
          const out = cls.map(c => { const e = document.createElement('div'); e.className = c; host.append(e); return [c, getComputedStyle(e).lineHeight]; });
          out.push(['k-accordion > summary', getComputedStyle(host.querySelector('summary')).lineHeight]);
          out.push(['k-table th', getComputedStyle(host.querySelector('th')).lineHeight]);
          host.remove();
          return out;
        }""")
        for name, lh in got:
            with self.subTest(control=name):
                self.assertEqual(lh, "normal")


if __name__ == "__main__":
    unittest.main()
