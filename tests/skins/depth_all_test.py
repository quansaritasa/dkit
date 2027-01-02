"""Shadow depth (kit.custom depth) reaches every framed control and panel in the gallery, in every skin.

Walks the whole gallery: any k-* element with a frame (a border on all four sides) or a well (its own fill, padded)
must show a different box-shadow at depth 0 and depth 8. An element cut by clip-path (geo's chamfer) loses any outer
shadow, so for it only the inset layers count. New controls are covered automatically; one that is flat
by design goes in UNSHADOWED with its reason.

Run: cd tests && python3 -m unittest depth_all_test   (needs playwright and Go)
"""
from server import Server

SKINS = ("classic", "geo", "soft", "dense", "ink", "wire", "terra", "arcade", "league", "pixel")

# flat by design: fill-only or unframed buttons, small inline marks, selection states inside a control, the HUD (own SVG edge),
# a flush sidebar (part of the page, not a card on it; custom.css leaves it out of depth)
UNSHADOWED = ", ".join((
    ":disabled", "[aria-disabled='true']",
    ".k-card-flat", ".k-set-card", ".k-sidebar-flush",
    ".k-btn-flat", ".k-btn-link", ".k-btn-soft", ".k-input-flat",
    ".k-spinner", ".k-chip", ".k-status", ".k-badge", ".k-num", ".k-dot", ".k-avatar", ".k-meter-h",
    ".k-calendar-day", ".k-sidenav-item", ".k-tab", ".k-tabbar-tab", ".k-seg-item", ".k-tree-item", ".k-menu-item",
    "[class*='k-hud']",
))

SHADOWS = r"""async (depth) => {
  const kit = await import('/kit/kit.js'); kit.custom.set({ depth });
  await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
  const out = {};
  document.querySelectorAll('[class*="k-"]').forEach((e) => { e.dataset.pid ??= window.pid = (window.pid || 0) + 1; /* never an index: the gallery adds chat bubbles meanwhile */ const s = getComputedStyle(e);
    out[e.dataset.pid] = s.clipPath === 'none' ? s.boxShadow : s.boxShadow.split(/,(?![^(]*\))/).filter(l => l.includes('inset')).join(','); });
  return out; }"""

FRAMED = r"""skip => { const res = {};
  const alpha = c => { const m = c.match(/[\d.]+/g); return !m ? 0 : (c.startsWith('rgba') || c.includes('/')) ? +m[m.length - 1] : 1 };
  document.querySelectorAll('[data-pid]').forEach(e => {
    if (typeof e.className !== 'string' || !/(^|\s)k-/.test(e.className) || e.matches(skip)) return;
    const s = getComputedStyle(e), r = e.getBoundingClientRect();
    if (r.width < 1 || r.height < 1 || s.visibility === 'hidden') return;
    const sides = ['Top', 'Right', 'Bottom', 'Left'].filter(k => parseFloat(s['border' + k + 'Width']) >= 1 && alpha(s['border' + k + 'Color']) > 0).length;
    const ps = e.parentElement && getComputedStyle(e.parentElement).backgroundColor;
    const well = alpha(s.backgroundColor) > 0 && s.backgroundColor !== ps && parseFloat(s.paddingTop) > 0;
    if (sides === 4 || well) res[e.dataset.pid] = (e.id ? '#' + e.id + ' ' : '') + e.tagName.toLowerCase() + '.' + [...e.classList].filter(c => c.startsWith('k-')).join('.');
  });
  return res; }"""


class DepthAll(Server):
    maxDiff = None

    def tearDown(self):
        pass  # each skin opens and closes its own page

    def test_every_framed_control_follows_depth(self):
        for skin in SKINS:
            with self.subTest(skin=skin):
                page = self.browser.new_page(viewport={"width": 1600, "height": 1200})
                try:
                    page.goto(self.url.replace("/#", f"/gallery.html?skin={skin}#"))
                    page.wait_for_selector("#demo-dtree")
                    page.add_style_tag(content="*, *::before, *::after { transition: none !important; animation: none !important }")
                    flat, deep = page.evaluate(SHADOWS, 0), page.evaluate(SHADOWS, 8)
                    framed = page.evaluate(FRAMED, UNSHADOWED)
                    stuck = sorted({name for pid, name in framed.items() if flat.get(pid) == deep.get(pid)})
                    self.assertEqual(stuck, [], f"{skin}: these ignore the shadow depth")
                finally:
                    page.close()
