"""icon lead: each glyph's --k-icon-lead matches the blank space left of its ink, and an icon + label button
shows its icon ink as far from the left edge as the label sits from the right.

Run: python3 -m unittest discover -s tests -p icon_lead_test.py   (needs playwright; no Go needed)
"""
import unittest

from kitpage import KitPage

# measured: the glyph drawn at 10x (200px for 20 units), its ink's left edge with half the 1.8 stroke counted
LEADS = """async () => {
  const kit = await import('/kit/kit.js');
  return kit.iconNames.map((n) => {
    const s = kit.icon(n), svg = s.querySelector('svg');
    svg.setAttribute('width', 200); svg.setAttribute('height', 200);
    document.body.append(s);
    let x = 99;
    for (const c of svg.children) x = Math.min(x, c.getBBox().x - (c.getAttribute('fill') === 'currentColor' ? 0 : 0.9));
    s.remove();
    return [n, Math.max(0, x), +(s.style.getPropertyValue('--k-icon-lead') || 0)];
  });
}"""

# gaps inside icon + label buttons: icon ink to the left edge, label to the right edge
GAPS = """async (variants) => {
  const kit = await import('/kit/kit.js');
  const out = [];
  for (const v of variants) for (const n of ['up', 'chevronRight', 'star', 'plus']) for (const mode of ['direct', 'placeholder']) {
    const b = document.createElement('button');
    b.className = 'k-btn ' + v;
    if (mode === 'direct') b.append(kit.icon(n));
    else { const p = document.createElement('span'); p.dataset.icon = n; p.append(kit.icon(n)); b.append(p); }
    const t = document.createElement('span'); t.textContent = 'Push'; b.append(t);
    document.body.append(b);
    const r = b.getBoundingClientRect(), bw = parseFloat(getComputedStyle(b).borderLeftWidth);
    let ink = 1e9;
    for (const c of b.querySelectorAll('svg > *')) ink = Math.min(ink, c.getBoundingClientRect().left);
    const half = 0.9 * b.querySelector('svg').getBoundingClientRect().width / 20; // stroke half, outside the bbox
    out.push([v + ' ' + n + ' ' + mode, ink - half - r.left - bw, parseFloat(getComputedStyle(b).paddingLeft)]);
    b.remove();
  }
  return out;
}"""

ICON_ONLY = """async () => {
  const kit = await import('/kit/kit.js');
  const b = kit.iconBtn('flat', 'up', 'Up'); document.body.append(b);
  const r = b.getBoundingClientRect(), g = b.querySelector('svg').getBoundingClientRect();
  return (g.left + g.width / 2) - (r.left + r.width / 2);
}"""


class IconLead(KitPage):
    def test_lead_matches_glyph(self):
        for name, measured, lead in self.page.evaluate(LEADS):
            with self.subTest(icon=name):
                self.assertAlmostEqual(lead, round(measured, 1), delta=0.11, msg="LEAD in dom.js is stale")

    def test_icon_ink_starts_at_padding(self):
        for name, gap, pad in self.page.evaluate(GAPS, ["k-btn-flat k-btn-sm", "k-btn-outline", "k-btn-primary k-btn-xs"]):
            with self.subTest(button=name):
                self.assertAlmostEqual(gap, pad, delta=0.5, msg="icon ink %.2fpx from the left, padding %.2fpx" % (gap, pad))

    def test_icon_only_square_stays_centred(self):
        self.assertLessEqual(abs(self.page.evaluate(ICON_ONLY)), 0.5)


if __name__ == "__main__":
    unittest.main()
