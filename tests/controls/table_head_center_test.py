"""Table headers centre their text vertically in every skin: the glyphs' ink sits in the middle of the header band
(borders included, as the eye sees it), for .k-table th and .k-vtable-th. Rendered at 2x; tolerance 0.5 CSS px (1 px for .k-vtable-th, see SLACK).

Run: cd tests && python3 -m unittest table_head_center_test   (needs playwright, Pillow and Go)
"""
import io

from PIL import Image

from skincss import skins
from server import Server

TEXT_X = """e => { const t = [...e.querySelectorAll('*')].concat(e).flatMap(n => [...n.childNodes]).find(n => n.nodeType === 3 && n.textContent.trim());
  const r = document.createRange(); r.selectNodeContents(t); const a = r.getBoundingClientRect(), b = e.getBoundingClientRect();
  const c = getComputedStyle(e);
  return [a.left - b.left, a.right - b.left, parseFloat(c.borderTopWidth), parseFloat(c.borderBottomWidth)] }"""
# Glyphs snap to the device pixel grid, so one shot reads the ink up to 1 CSS px off depending on where the cell
# lands, and that moves with every gallery change above it. Shots a quarter CSS px apart average the snap out.
SHIFTS = (0, .25, .5, .75)
# The vtable head sits in its own scroller layer, snapped on its own, so even the average still moves by up to
# 1 CSS px with the page's width and height; its cells get that much slack (device px, at 2x). The gallery's first
# .k-table is k-table-sticky, so its head is in a scroller too (dense reads +0.62 or -0.38 px as the viewport changes).
SLACK = {".k-table th >> nth=1": 2, ".k-vtable-th >> nth=1": 2, "#demo-reply th >> nth=1": 1}
CELLS = (".k-table th >> nth=1", ".k-vtable-th >> nth=1", "#demo-reply th >> nth=1")  # not the first cell: a rounded frame curves into the corner one; the reply one is a k-table-compact


def offset(png, x0, x1, bt, bb):
    """Ink centre minus band centre in device px. Ink is read over the text's columns, inside the borders (a rounded
    frame or a double rule must not count as text); the band centre includes the borders, as the eye sees them."""
    im = Image.open(io.BytesIO(png)).convert("RGB")
    w, h = im.size
    px, xs = im.load(), range(int(x0 * 2) + 1, int(x1 * 2) - 1)
    bg = px[min(w - 1, int(x1 * 2) + 4), h // 2]
    rows = [y for y in range(int(bt * 2), h - int(bb * 2)) if 0 < sum(1 for x in xs if sum(abs(a - b) for a, b in zip(px[x, y], bg)) > 150) < len(xs) * .9]
    return (rows[0] + rows[-1]) / 2 - (h - 1) / 2


class TableHeadCenter(Server):
    def tearDown(self):
        pass  # each skin opens and closes its own page

    def test_header_text_centred_in_every_skin(self):
        for skin in ["classic"] + list(skins()):
            page = self.browser.new_page(viewport={"width": 1280, "height": 900}, device_scale_factor=2)
            try:
                page.goto(self.url.replace("/#", f"/gallery.html?skin={skin}#"))
                page.wait_for_selector("#demo-dtree")
                for sel in CELLS:
                    with self.subTest(skin=skin, cell=sel.split(" >>")[0]):
                        el, ds = page.locator(sel), []
                        for shift in SHIFTS:
                            page.evaluate(f"document.body.style.paddingTop = '{shift}px'")
                            el.scroll_into_view_if_needed()
                            ds.append(offset(el.screenshot(), *el.evaluate(TEXT_X)))
                        d = sum(ds) / len(ds)
                        self.assertLessEqual(abs(d), SLACK[sel], f"{skin} {sel}: text is {d / 2:+.2f}px off centre")
            finally:
                page.close()
