"""base/chrome.js: every overlay takes chrome { head, line, headBg, headInk, footLine, footBg, footInk } and paints its head and foot rows, in every skin.

Run: cd tests && python3 -m unittest base.chrome_test   (needs playwright; no Go needed)
"""
from kitpage import KitPage
from skincss import skins

CH = "{ line: false, headBg: 'rgb(10, 20, 30)', headInk: 'rgb(200, 210, 220)', footLine: true, footBg: 'rgb(40, 50, 60)' }"
OPENERS = {
    "dialog": ("kit.dialog({ title: 'T', body: 'x', chrome: %s })" % CH, "dialog.k-dialog[open]", ".k-dialog-foot"),
    "drawer": ("kit.drawer({ title: 'T', body: 'x', foot: kit.btn('', null, 'OK'), chrome: %s })" % CH, ".k-drawer-panel", ".k-drawer-foot"),
    "popover": ("(document.body.append(kit.btn('', null, 'A')), kit.popover(document.body.lastChild, 'x', { title: 'T', foot: kit.btn('', null, 'OK'), chrome: %s }))" % CH, ".k-popover", ".k-popover-foot"),
}
MEASURE = """([box, foot]) => {
  const b = document.querySelector(box), h = b.querySelector(':scope > .k-win-head'), f = b.querySelector(foot);
  const hs = getComputedStyle(h), fs = getComputedStyle(f);
  return { line: hs.borderBottomStyle, bg: hs.backgroundColor, ink: getComputedStyle(h.querySelector('.k-win-title')).color,
    icon: getComputedStyle(h.querySelector('button')).color, footLine: fs.borderTopStyle, footBg: fs.backgroundColor };
}"""


class Chrome(KitPage):
    def open(self, skin, js):
        self.page.reload()
        self.page.evaluate("(s) => s === 'default' || (document.documentElement.dataset.skin = s)", skin)
        self.page.evaluate("async () => { window.kit = await import('/kit/kit.js'); %s; }" % js)
        self.page.wait_for_timeout(350)

    def test_chrome_in_every_skin(self):
        for skin in ["default", *skins()]:
            for name, (js, box, foot) in OPENERS.items():
                with self.subTest(skin=skin, overlay=name):
                    self.open(skin, js)
                    m = self.page.evaluate(MEASURE, [box, foot])
                    self.assertEqual(m, {"line": "none", "bg": "rgb(10, 20, 30)", "ink": "rgb(200, 210, 220)", "icon": "rgb(200, 210, 220)",
                                         "footLine": "solid", "footBg": "rgb(40, 50, 60)"})

    def test_defaults_keep_the_line_and_no_strip(self):
        self.open("default", "kit.dialog({ title: 'T', body: 'x' })")
        m = self.page.evaluate("""() => ({ line: getComputedStyle(document.querySelector('.k-dialog .k-win-head')).borderBottomStyle,
          foot: getComputedStyle(document.querySelector('.k-dialog-foot')).borderTopStyle })""")
        self.assertEqual(m, {"line": "solid", "foot": "none"})

    def test_head_false_drops_the_head(self):
        for js, box in [("kit.dialog({ title: 'T', chrome: { head: false } })", "dialog.k-dialog[open]"),
                        ("kit.drawer({ title: 'T', chrome: { head: false } })", ".k-drawer-panel"),
                        ("kit.menu({ x: 10, y: 10 }, [{ label: 'a' }], { title: 'T', chrome: { head: false } })", ".k-menu")]:
            with self.subTest(js=js):
                self.open("default", js)
                self.assertEqual(self.page.evaluate("(s) => document.querySelectorAll(s + ' .k-win-head, ' + s + ' .k-menu-head').length", box), 0)

    def test_menu_head_colours(self):
        self.open("default", "kit.menu({ x: 10, y: 10 }, [{ label: 'a' }], { title: 'T', chrome: { line: false, headBg: 'rgb(1, 2, 3)', headInk: 'rgb(4, 5, 6)' } })")
        m = self.page.evaluate("() => { const s = getComputedStyle(document.querySelector('.k-menu-head')); return [s.borderBottomStyle, s.backgroundColor, s.color]; }")
        self.assertEqual(m, ["none", "rgb(1, 2, 3)", "rgb(4, 5, 6)"])
