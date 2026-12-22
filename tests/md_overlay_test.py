"""md-editor's full-screen chart (.mermaid-fullscreen-overlay, position: fixed) covers the whole window from inside a
drawer in every skin. Geo chamfers the drawer panel with clip-path, which clips fixed children too; the panel drops
it while the overlay is open. Esc closes the overlay first, the drawer only on the next press.

Run: cd tests && python3 -m unittest md_overlay_test   (needs playwright and Go)
"""
from skincss import skins
from ui_test import Server

OPEN = """async (skin) => {
  document.documentElement.dataset.skin = skin;
  const kit = await import('/kit/kit.js');
  const body = document.createElement('div'); body.className = 'md-editor';
  kit.drawer({ title: 'Chart', body, side: 'right', width: '30rem' });
  await new Promise((r) => setTimeout(r, 400));
  const ov = document.createElement('div'); ov.className = 'mermaid-fullscreen-overlay';
  ov.style.cssText = 'position: fixed; inset: 0; z-index: 9999';
  body.append(ov);
  addEventListener('keydown', (e) => { if (e.key === 'Escape') ov.remove(); }); // md-editor closes it on Esc
  return [20, innerWidth - 20].every((x) => document.elementFromPoint(x, 20) === ov);
}"""


class MdOverlay(Server):
    def tearDown(self):
        pass  # each skin opens and closes its own page

    def test_fullscreen_chart_covers_window_from_a_drawer(self):
        for skin in ["classic"] + list(skins()):
            page = self.browser.new_page(viewport={"width": 1280, "height": 800})
            try:
                page.goto(self.url)
                page.wait_for_function("document.readyState === 'complete'")
                with self.subTest(skin=skin):
                    self.assertTrue(page.evaluate(OPEN, skin), f"{skin}: the full-screen chart is cut to the drawer")
                    page.keyboard.press("Escape")
                    self.assertEqual(page.locator(".mermaid-fullscreen-overlay").count(), 0)
                    self.assertEqual(page.locator(".k-drawer").count(), 1, f"{skin}: Esc closed the drawer with the chart")
            finally:
                page.close()
