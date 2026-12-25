"""skills/use-dkit/dkit.py on a page of its own, and on a rebuilt one (examples/sprint-board).

Run: cd tests && python -m unittest use_dkit_test
"""
import shutil
import sys
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "skills" / "use-dkit"))
import dkit  # noqa: E402
from inject import inject, restyle  # noqa: E402

BOARD = ROOT / "examples" / "sprint-board"
QVIEW = ROOT / "examples" / "qview"  # a local copy of a private app: never committed
needs_qview = unittest.skipUnless(QVIEW.is_dir(), "no local qview copy")

PAGE = """<!doctype html>
<html lang="en"><head><title>x</title><link rel="icon" href="data:,"><link rel="stylesheet" href="site.css"></head>
<body><div class="row"><button class="btn btn-danger btn-sm" id="del" type="button">Delete</button>
<label>Name <input></label><label><input type="checkbox"> On</label></div>
<div role="tablist"><button role="tab" aria-selected="true">One</button></div>
<div role="menu" hidden><button role="menuitem">Open</button></div><dialog></dialog>
<button class="btn" id="save">Save</button><button class="btn edge">Edge</button><p id="late"></p>
<div class="ctx-menu"><button class="item">Copy</button><button class="danger">Drop</button></div>
<button class="pick"><span>Light</span> <span>theme</span></button>
<script>const s = "<button>in a script</button>"; document.querySelector("#del").onclick = () => { document.title = "deleted"; }; document.querySelector("#late").innerHTML = '<i class="star">s</i>';</script></body></html>
"""


class UseDkit(unittest.TestCase):
    def test_the_example_keeps_to_the_contracts(self):
        self.assertEqual(dkit.check(BOARD)[0], [])

    def test_mistakes_are_named(self):
        with tempfile.TemporaryDirectory(dir=BOARD.parent) as tmp:  # beside the example, so ../../web still resolves
            copy = Path(tmp)
            shutil.copytree(BOARD, copy, dirs_exist_ok=True)
            html = (copy / "index.html").read_text(encoding="utf-8")
            html = html.replace('class="k-tabs" role="tablist" aria-label="Views"', 'class="k-tabs k-tabs-pill" aria-label="Views"')
            (copy / "index.html").write_text(html, encoding="utf-8")
            (copy / "app.css").write_text("body { color: #123456 }", encoding="utf-8")
            (copy / "app.js").write_text((copy / "app.js").read_text(encoding="utf-8").replace('"sprint/push"', '"sprint/send"'), encoding="utf-8")
            bad = "\n".join(dkit.check(copy)[0])
        for part in ("k-tabs-pill is in no contract", "k-tabs has role null, spec says tablist", "raw colour #123456", "lacks the route sprint/send", "route sprint/push, which no page calls"):
            self.assertIn(part, bad)

    def test_the_example_works(self):
        with dkit.opened(BOARD) as (page, errors):
            page.click("tr[data-id='32'] .k-btn-link")
            page.wait_for_selector(".k-card-title:text('Velocity')")
            self.assertEqual(page.get_attribute("tr[data-id='32']", "aria-selected"), "true")
            self.assertEqual(page.evaluate("getComputedStyle(document.querySelector('button.k-fold')).borderTopWidth"), "0px")  # no browser button frame
            page.click(".k-fold:has-text('Backlog')")
            self.assertFalse(page.is_visible("tr[data-id='L1']"))
            page.fill("#search", "guided")
            self.assertEqual(page.locator("tr[data-id]:visible").count(), 1)
            page.fill("#search", "")
            page.click(".k-breadcrumbs ~ .k-btn, nav:has(.k-breadcrumbs) ~ .k-btn")
            page.click(".k-menu-item:has-text('Done')")
            page.wait_for_selector("tr[data-id='32'] .k-status-success")
            page.click("[data-push='all']")
            page.wait_for_selector(".k-toast")
            page.click("#filter")
            page.click(".k-filter-pill:has-text('Backlog')")
            self.assertEqual(page.locator("tr[data-id]:visible").count(), 1)
            page.keyboard.press("Escape")
            page.click("#skin")
            page.click(".k-menu-item:has-text('Ink')")
            self.assertEqual(page.evaluate("document.documentElement.dataset.skin"), "ink")
            self.assertEqual(errors, [])

    def test_inject_puts_the_kit_into_a_page(self):
        with tempfile.TemporaryDirectory() as tmp:
            page = Path(tmp) / "page.html"
            (Path(tmp) / "site.css").write_text(
                "button { background: rgb(1, 2, 3); border-radius: 0 } .row { display: grid; gap: 11px } #save { display: none } .edge { position: absolute } .star { color: rgb(200, 0, 0) }", encoding="utf-8")
            page.write_text(PAGE, encoding="utf-8")
            before = page.read_text(encoding="utf-8")
            inject(page, dry=True)
            self.assertEqual(page.read_text(encoding="utf-8"), before)
            _, notes = inject(page)
            html = page.read_text(encoding="utf-8")
            for part in ('<button class="k-btn k-btn-danger k-btn-sm btn btn-danger btn-sm" id="del"', 'data-manual', '<button role="menuitem">', '"<button>in a script</button>"', '<input class="k-check" type="checkbox"',
                         '<div class="k-menu ctx-menu">', '<button class="k-menu-item item">', '<button class="k-menu-item k-menu-item-danger danger">', '<button class="pick">'):
                self.assertIn(part, html)
            self.assertTrue(any("kit.dialog" in n for n in notes))
            inject(page)
            self.assertEqual(page.read_text(encoding="utf-8"), html)  # a second run changes nothing
            self.assertEqual(dkit.check(page)[0], ["menu: k-menu-item has role button, spec says menuitem,menuitemcheckbox,option"])  # what inject said to decide
            with dkit.opened(page) as (live, errors):
                css = lambda sel, p: live.evaluate("([s, p]) => getComputedStyle(document.querySelector(s))[p]", [sel, p])  # noqa: E731
                self.assertEqual(css(".ctx-menu", "animationName"), "k-fade")  # its script measures it while it opens
                self.assertNotEqual(css("#del", "backgroundColor"), "rgb(1, 2, 3)")  # the kit wins on a control
                self.assertEqual(css(".row", "rowGap"), "11px")  # the app keeps its layout
                self.assertEqual(css("#save", "display"), "none")  # what the app hides stays hidden
                self.assertEqual(css(".edge", "position"), "absolute")
                self.assertEqual(css(".star", "color"), "rgb(200, 0, 0)")  # and what has no kit class keeps its look
                live.click("#del")
                self.assertEqual(live.title(), "deleted")  # its own script still works
                self.assertEqual(errors, [])

    def test_a_page_that_links_the_kit_keeps_its_address(self):
        with tempfile.TemporaryDirectory() as tmp:
            page = Path(tmp) / "page.html"
            page.write_text('<head><link href="vendor/kit.css" rel="stylesheet"><link id="theme" rel="stylesheet" href="a.css"></head><button>x</button>', encoding="utf-8")
            inject(page)
            html = page.read_text(encoding="utf-8")
            self.assertEqual(html.count("kit.css"), 1)
            self.assertIn('src="vendor/kit.js"', html)
            self.assertIn('<link id="theme" rel="stylesheet" href="a.css">', html)  # a script swaps it
            self.assertLess(html.index("a.css"), html.index("dkit-app.css"))
            (Path(tmp) / "dkit-app.css").write_text("/* colours */", encoding="utf-8")
            page.write_text("<head></head><button>x</button>", encoding="utf-8")
            inject(page)
            self.assertEqual((Path(tmp) / "dkit-app.css").read_text(encoding="utf-8"), "/* colours */")  # a second page does not wipe it

    @needs_qview
    def test_the_qview_example(self):
        self.assertEqual(dkit.check(QVIEW)[0], [])
        with dkit.opened(QVIEW) as (page, errors):
            page.wait_for_selector("#splash", state="detached")
            page.click("#cat-local")
            self.assertEqual(page.get_attribute("#cat-local", "aria-selected"), "true")
            page.click("#cat-all")
            page.click("#sort-btn")
            page.focus("#sort-menu [role=menuitem]")
            page.keyboard.press("ArrowDown")
            self.assertEqual(page.evaluate("document.activeElement.dataset.sort"), "name-desc")
            page.keyboard.press("Enter")
            self.assertIn("active", page.get_attribute("[data-sort=name-desc]", "class"))
            page.click("#tree a.file:has-text('README')")
            page.wait_for_selector("#content :text('Qview demo library')")
            self.assertEqual(errors, [])

    @needs_qview
    def test_qview_keeps_its_saved_mode(self):
        state = "[document.documentElement.classList.contains('dark'), document.querySelector('#theme-btn').getAttribute('aria-checked')]"
        with dkit.opened(QVIEW) as (page, _):
            for system, saved, want in (("light", "1", [True, "false"]), ("dark", "0", [False, "true"])):
                page.emulate_media(color_scheme=system)
                page.evaluate("(v) => localStorage.setItem('md-theme', v)", saved)
                page.reload(wait_until="networkidle")
                self.assertEqual(page.evaluate(state), want)
                self.assertEqual(page.evaluate("getComputedStyle(document.documentElement).colorScheme"), "dark" if want[0] else "light")

    @needs_qview
    def test_qview_menu_stays_in_the_window(self):
        with dkit.opened(QVIEW, 1440, 700) as (page, _):
            page.wait_for_selector("#splash", state="detached")
            page.click("#tree a.file:has-text('README')", button="right")
            page.evaluate("Promise.all(document.querySelector('#ctx-menu').getAnimations().map((a) => a.finished))")
            self.assertLessEqual(page.evaluate("document.querySelector('#ctx-menu').getBoundingClientRect().bottom"), 696.5)  # qview leaves 4px

    @needs_qview
    def test_qview_details(self):
        with dkit.opened(QVIEW, 1440, 900) as (page, _):
            page.wait_for_selector("#splash", state="detached")
            css = lambda sel, p: page.evaluate("([s, p]) => getComputedStyle(document.querySelector(s))[p]", [sel, p])  # noqa: E731
            self.assertEqual(css("#zoom-in", "fontSize"), "15px")
            self.assertIn("Cascadia Code", css("#set-speak-rules", "fontFamily"))
            page.focus("#content")
            page.keyboard.press("Control+f")
            page.wait_for_selector("#find-next", state="visible")
            self.assertLessEqual(page.evaluate("document.querySelector('#find-bar').getBoundingClientRect().width"), 314)  # as wide as in qview itself
            page.keyboard.press("Escape")
            page.add_style_tag(content="* { transition: none !important }")
            for skin in ("geo", "ink", "soft", "dense", "wire"):  # one accent: qview's
                page.evaluate("(s) => { document.documentElement.dataset.skin = s; }", skin)
                accent = page.evaluate("(() => { const p = document.body.appendChild(document.createElement('i')); p.style.color = 'var(--accent)'; const c = getComputedStyle(p).color; p.remove(); return c; })()")
                for sel in ("#cat-all", "#tree-wrap-btn"):
                    self.assertEqual(css(sel, "color"), accent, f"{sel} in {skin}")

    def test_inject_reads_components_and_templates(self):
        jsx, _, notes = restyle('<button onClick={() => a > b} className="btn-primary">x</button><select className={pick}/><Button/>', ".jsx")
        self.assertIn('<button onClick={() => a > b} className="k-btn k-btn-primary btn-primary">', jsx)
        self.assertIn("<select className={pick}/><Button/>", jsx)
        self.assertEqual(len(notes), 1)
        with tempfile.TemporaryDirectory() as tmp:
            page = Path(tmp) / "base.html"
            page.write_text('<head><link rel="stylesheet" href="{% static "a.css" %}"></head><input {% if x > 1 %}disabled{% endif %}>', encoding="utf-8")
            inject(page)
            html = page.read_text(encoding="utf-8")
        self.assertIn('<link rel="stylesheet" href="{% static "a.css" %}">', html)  # the app's sheet stays as it is
        self.assertIn('<input class="k-input" {% if x > 1 %}disabled{% endif %}>', html)


if __name__ == "__main__":
    unittest.main()
