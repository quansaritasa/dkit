"""kit.pickFolder / kit.pickFile: OS dialog route on Wails, kit fallback elsewhere, null on cancel.

Run: cd tests && python3 -m unittest pickpath_test   (needs playwright; no Go needed)
"""
import unittest

from kitpage import KitPage

SETUP = """async ([name, reply]) => { const kit = await import('/kit/kit.js'); window.__calls = [];
  kit.setTransport({ name, call: async (route, args) => { window.__calls.push(route + ':' + args.path);
    if (reply === 'missing') throw new Error('unknown route ' + route); return { path: reply, repos: [] }; } });
  window.__kit = kit; }"""


class PickPath(KitPage):
    def pick(self, name, reply, expr):
        self.page.goto(self.url)
        self.page.evaluate(SETUP, [name, reply])
        return self.page.evaluate("async () => { const r = await %s; return [r, window.__calls]; }" % expr)

    def test_wails_uses_os_dialog(self):
        r, calls = self.pick("wails", "/a/b.md", "__kit.pickFile({ path: '/a' })")
        self.assertEqual(r, "/a/b.md")
        self.assertEqual(calls, ["filepicker/pick:/a"])
        r, calls = self.pick("wails", "/a", "__kit.pickFolder({ path: '/x' })")
        self.assertEqual((r, calls), ("/a", ["folderpicker/pick:/x"]))

    def test_cancel_is_null(self):
        r, _ = self.pick("wails", "", "__kit.pickFile()")
        self.assertIsNone(r)

    def test_missing_route_falls_back_to_typed_path(self):
        self.page.goto(self.url)
        self.page.evaluate(SETUP, ["wails", "missing"])
        self.page.evaluate("() => { window.__p = __kit.pickFile({ title: 'Open file' }); }")
        self.page.locator("dialog.k-dialog input").fill("/typed.md")
        self.page.click("dialog.k-dialog button:has-text('Open')")
        self.assertEqual(self.page.evaluate("() => window.__p"), "/typed.md")

    def test_browser_falls_back_to_folderpicker(self):
        self.page.goto(self.url)
        self.page.evaluate(SETUP, ["test", "/never"])
        self.page.evaluate("() => { __kit.pickFolder(); }")
        self.page.locator("dialog.k-folderpicker").wait_for(state="attached")
        self.assertNotIn("folderpicker/pick:", ",".join(self.page.evaluate("() => window.__calls")))


if __name__ == "__main__":
    unittest.main()
