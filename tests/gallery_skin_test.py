"""The gallery renders every section and control in every skin (classic plus each skin-<name>*.css) without page errors.

Run: cd tests && python3 -m unittest gallery_skin_test   (needs playwright and Go)
"""
import unittest

from skincss import skins, token
from skin_tokens_test import DEFAULTS
from ui_test import Server

CONTROLS = ["btn", "input", "select", "textarea", "check", "radio", "switch", "seg", "tabs", "card", "badge", "vtable-th",
            "tree-label", "alert", "progress", "label", "navbar", "breadcrumbs", "avatar"]


class GallerySkin(Server):
    def tearDown(self):
        pass  # each test opens and closes its own page and checks its own errors

    def open(self, skin):
        page = self.browser.new_page(viewport={"width": 1280, "height": 900})
        errors = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.add_init_script("try { localStorage.removeItem('kit-skin') } catch (e) {}")
        page.goto(self.url.replace("/#", "/gallery.html#"))
        page.wait_for_selector("#demo-dtree")
        page.select_option("#skin-select", skin)
        return page, errors

    def check_skin(self, skin):
        page, errors = self.open(skin)
        try:
            self.assertEqual(page.evaluate("document.documentElement.dataset.skin || ''"), skin)
            for i in range(page.locator("#sections > section").count()):
                box = page.locator("#sections > section").nth(i).bounding_box()
                self.assertTrue(box and box["width"] > 0 and box["height"] > 0, f"{skin} section {i}")
            for name in CONTROLS:
                with self.subTest(skin=skin, control=name):
                    w = page.evaluate("""n => [...document.querySelectorAll('.k-' + n)]
                        .reduce((m, e) => Math.max(m, e.getBoundingClientRect().width), 0)""", name)
                    self.assertGreater(w, 0)
            clip = page.evaluate("getComputedStyle(document.querySelector('.k-btn')).clipPath")
            corner = page.evaluate("getComputedStyle(document.documentElement).getPropertyValue('--k-corner').trim()")
            want = (token(skin, "--k-corner"), token(skin, "--k-clip")) if skin else (DEFAULTS["--k-corner"], DEFAULTS["--k-clip"])
            self.assertEqual(corner, want[0])
            self.assertEqual(clip == "none", want[1] == "none")
            return page, errors
        finally:
            self.assertEqual(errors, [])

    def test_every_skin(self):
        """The switch lists classic plus every skin file group, and each one renders."""
        page, _ = self.open("")
        opts = page.eval_on_selector_all("#skin-select option", "os => os.map(o => o.value)")
        page.close()
        opts = [o for o in opts if o != "geo-old"]  # comparison-only option: pre-audit geo colours
        self.assertEqual(sorted(opts), sorted([""] + list(skins())))
        for skin in opts:
            with self.subTest(skin=skin or "classic"):
                page, _ = self.check_skin(skin)
                page.close()

    def test_reduced_motion_stops_pulse(self):
        page, _ = self.open("geo")
        page.emulate_media(reduced_motion="reduce")
        page.focus(".k-btn")
        name = page.evaluate("getComputedStyle(document.activeElement).animationName")
        self.assertEqual(name, "none")
        page.close()

    def test_select_list_does_not_cover_control(self):
        page, _ = self.open("")
        for y in (20, 860):  # control near the top (opens below) and near the bottom (opens above)
            page.evaluate("y => { const s = document.getElementById('skin-select'); s.style.position = 'fixed'; s.style.top = y + 'px'; s.style.left = '40px'; }", y)
            page.click("#skin-select")
            page.wait_for_selector(".k-menu")
            m = page.locator(".k-menu").bounding_box()
            c = page.locator("#skin-select").bounding_box()
            self.assertTrue(m["y"] >= c["y"] + c["height"] - 1 or m["y"] + m["height"] <= c["y"] + 1, f"overlap at y={y}")
            page.click(".k-menu-item:has-text('geo')")
            self.assertEqual(page.evaluate("document.documentElement.dataset.skin || ''"), "geo")
            page.select_option("#skin-select", "")
        page.close()

    def test_geo_restyles_status_and_metrics(self):
        page, _ = self.open("geo")
        for sel in (".k-status", ".k-meter", ".k-progress", ".k-avatar"):
            r = page.evaluate("s => { const c = getComputedStyle(document.querySelector(s)); return [c.borderTopLeftRadius, c.clipPath] }", sel)
            self.assertEqual(r[0], "0px", sel)
        self.assertNotEqual(page.evaluate("getComputedStyle(document.querySelector('.k-status')).clipPath"), "none")
        page.close()

    def test_geo_selected_pill_is_readable(self):
        page, _ = self.open("geo")
        page.add_style_tag(content="*, *::before, *::after { transition: none !important }")  # read settled colours, not a mid-fade
        for theme in ("light", "dark"):
            page.evaluate("t => document.documentElement.dataset.theme = t", theme)
            lum = page.evaluate("""() => {
                const e = document.querySelector('.k-tabs-pills .k-tab[aria-selected="true"]');
                const c = document.createElement('canvas').getContext('2d');
                const rgba = (v) => { c.clearRect(0, 0, 1, 1); c.fillStyle = v; c.fillRect(0, 0, 1, 1); return [...c.getImageData(0, 0, 1, 1).data]; };
                const st = getComputedStyle(e), fg = rgba(st.color).slice(0, 3), bg = rgba(st.backgroundColor);
                let n = e.parentElement, base = [255, 255, 255, 0];
                while (n && !(base = rgba(getComputedStyle(n).backgroundColor))[3]) n = n.parentElement;
                const a = bg[3] / 255, mix = bg.slice(0, 3).map((v, i) => v * a + base[i] * (1 - a));
                const L = (x) => x.map((v) => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }).reduce((s, v, i) => s + v * [.2126, .7152, .0722][i], 0);
                const [hi, lo] = [L(fg), L(mix)].sort((p, q) => q - p);
                return (hi + .05) / (lo + .05);
            }""")
            self.assertGreaterEqual(lum, 3, f"{theme} contrast {lum}")
        page.close()


if __name__ == "__main__":
    unittest.main()
