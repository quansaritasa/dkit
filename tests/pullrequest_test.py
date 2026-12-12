"""pullrequest: dialog sends the form to pr/create, shows backend errors, resolves null on cancel.

Run: cd tests && python3 -m unittest pullrequest_test   (needs playwright; no Go needed)
"""
import unittest

from kitpage import KitPage

MOUNT = """async (opts) => {
  const kit = await import('/kit/kit.js');
  window.calls = [];
  kit.setTransport({ name: 'test', listen() {}, call: async (m, args) => {
    calls.push([m, args]);
    if (opts.fail) throw new Error('gh: not logged in');
    return { url: 'https://github.com/o/r/pull/1', existing: false };
  } });
  window.done = kit.pullrequest({ repo: '/code/r', head: 'feat' });
}"""


class PullRequest(KitPage):
    def open(self, fail=False):
        self.page.evaluate(MOUNT, {"fail": fail})
        self.page.wait_for_selector("dialog.k-pullrequest[open]")

    def test_create_sends_form_and_resolves(self):
        self.open()
        self.page.fill("[aria-label=Title]", "Add thing")
        self.page.fill("[aria-label=Description]", "why")
        self.page.check("[aria-label=Draft]")
        self.page.click("dialog.k-pullrequest button.k-btn-primary")
        self.assertEqual(self.page.evaluate("done")["url"], "https://github.com/o/r/pull/1")
        self.assertEqual(self.page.evaluate("calls"), [["pr/create", {
            "repo": "/code/r", "title": "Add thing", "body": "why", "base": "", "head": "feat", "draft": True}]])

    def test_empty_title_is_not_sent(self):
        self.open()
        self.page.click("dialog.k-pullrequest button.k-btn-primary")
        self.assertEqual(self.page.get_attribute("[aria-label=Title]", "aria-invalid"), "true")
        self.assertEqual(self.page.evaluate("calls"), [])

    def test_backend_error_stays_open(self):
        self.open(fail=True)
        self.page.fill("[aria-label=Title]", "x")
        self.page.click("dialog.k-pullrequest button.k-btn-primary")
        self.page.wait_for_selector("dialog.k-pullrequest .k-alert-danger:not([hidden])")
        self.assertIn("not logged in", self.page.inner_text(".k-alert-danger"))

    def test_cancel_resolves_null(self):
        self.open()
        self.page.click("dialog.k-pullrequest button:has-text('Cancel')")
        self.assertIsNone(self.page.evaluate("done"))


if __name__ == "__main__":
    unittest.main()
