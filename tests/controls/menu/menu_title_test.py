"""Menu group names (k-menu-title) stand apart from the items under them, stay readable, and take --k-menu-title-ink.

Run: cd tests && python3 -m unittest menu_title_test   (needs playwright; no Go needed)
"""
from kitpage import KitPage

INKS = """async ([skin, theme]) => {
  const kit = await import('/kit/kit.js'), root = document.documentElement;
  root.dataset.theme = theme; skin ? root.dataset.skin = skin : delete root.dataset.skin;
  document.body.replaceChildren(document.createElement('button'));
  kit.menu(document.body.firstChild, [{ title: 'Claude' }, { label: 'Active', value: 1 }, { label: 'Plain', value: 2 }]);
  const cx = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
  const rgb = (...layers) => { cx.fillStyle = '#fff'; cx.fillRect(0, 0, 1, 1); for (const c of layers) { cx.fillStyle = c; cx.fillRect(0, 0, 1, 1); } return [...cx.getImageData(0, 0, 1, 1).data].slice(0, 3); };
  const lum = (c) => { const [r, g, b] = c.map((v) => { v /= 255; return v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }); return .2126 * r + .7152 * g + .0722 * b; };
  const title = document.querySelector('.k-menu-title'), css = (e) => getComputedStyle(e);
  const back = [css(document.body).backgroundColor, css(title.closest('.k-menu')).backgroundColor];
  const a = lum(rgb(...back, css(title).color)), b = lum(rgb(...back));
  const out = { title: rgb(...back, css(title).color), item: rgb(...back, css([...document.querySelectorAll('.k-menu-item')].at(-1)).color), contrast: (Math.max(a, b) + .05) / (Math.min(a, b) + .05) };
  const probe = document.body.appendChild(document.createElement('i')); probe.style.color = 'var(--k-head-ink)';
  out.head = css(title).color === css(probe).color;
  root.style.setProperty('--k-menu-title-ink', 'rgb(1, 2, 3)');
  out.set = css(title).color;
  root.style.removeProperty('--k-menu-title-ink');
  return out;
}"""


class MenuTitle(KitPage):
    def test_group_names_stand_apart_in_every_skin_and_theme(self):
        for skin in ["", "geo", "soft", "dense", "ink", "wire", "terra", "arcade", "league", "pixel"]:
            for theme in "light sage mint mist lavender blush dark midnight charcoal".split():
                with self.subTest(skin=skin, theme=theme):
                    self.page.goto(self.url)
                    got = self.page.evaluate(INKS, [skin, theme])
                    if not got["head"]:  # head ink (98142f9) is a header colour by choice; caps, size and weight set it apart
                        self.assertGreater(sum(abs(a - b) for a, b in zip(got["title"], got["item"])), 60, got)
                    self.assertGreaterEqual(got["contrast"], 4.5, got)
                    self.assertEqual(got["set"], "rgb(1, 2, 3)")
