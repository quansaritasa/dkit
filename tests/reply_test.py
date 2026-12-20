"""reply: typed blocks become k-reply markup; choice options are chips, or buttons with onChoice.

Run: cd tests && python3 -m unittest reply_test   (needs playwright; no Go needed)
"""
import unittest

from kitpage import KitPage

BLOCKS = [
    {"t": "header", "model": "Opus", "repo": "djob", "text": "Building"},
    {"t": "md", "text": "Added the flag."},
    {"t": "table", "cols": ["Check", "Result"], "rows": [["go test", "ok"]]},
    {"t": "code", "lang": "sh", "text": "go test ./..."},
    {"t": "plan", "steps": [{"text": "one", "status": "done"}, {"text": "two", "status": "doing"}]},
    {"t": "choice", "text": "Ship?", "options": [{"label": "Yes", "value": "ship it", "pick": True}, {"label": "No"}]},
    {"t": "end", "status": "partial"},
]


class Reply(KitPage):
    def setUp(self):
        super().setUp()
        self.page.evaluate("async () => { window.kit = await import('/kit/kit.js'); }")

    def draw(self, with_choice):
        return self.page.evaluate("""([blocks, withChoice]) => {
          window.sent = [];
          const n = kit.reply(blocks, withChoice ? { key: 't', onChoice: (v) => sent.push(v) } : {});
          document.body.replaceChildren(n);
          return [...n.children].map((c) => c.className);
        }""", [BLOCKS, with_choice])

    def test_blocks_map_to_markup(self):
        cls = self.draw(False)
        self.assertEqual(len(cls), 7)
        for i, want in enumerate(["k-reply-head", "k-reply-md", "k-table-wrap", "k-reply-code", "k-reply-plan", "k-reply-choice", "k-badge-warn"]):
            self.assertIn(want, cls[i])
        self.assertEqual(self.page.locator(".k-reply td").nth(1).text_content(), "ok")
        self.assertEqual(self.page.locator(".k-task-done").text_content(), "one")
        self.assertEqual(self.page.locator(".k-task-active").text_content(), "two")
        self.assertEqual(self.page.locator(".k-reply-options .k-chip").count(), 2)

    def test_choice_buttons_send_value(self):
        self.draw(True)
        self.page.locator(".k-reply-options button").first.click()
        self.page.locator(".k-reply-options button").nth(1).click()
        self.assertEqual(self.page.evaluate("sent"), ["ship it", "No"])


if __name__ == "__main__":
    unittest.main()
