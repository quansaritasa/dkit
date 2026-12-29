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

    def test_options_show_a_filled_key(self):
        """Each option leads with its letter on its own colour, and white stays readable (AA) on all of them, both themes."""
        for theme in ("light", "dark"):
            for live in (True, False):
                with self.subTest(theme=theme, live=live):
                    got = self.page.evaluate("""([theme, live]) => {
                      document.documentElement.dataset.theme = theme;
                      const options = [...'123456789'].map((n) => ({ label: 'Option ' + n }));
                      document.body.replaceChildren(kit.reply([{ t: 'choice', options }], live ? { onChoice() {} } : {}));
                      const ctx = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
                      const lum = (c) => { ctx.fillStyle = c; ctx.fillRect(0, 0, 1, 1);
                        const [r, g, b] = [...ctx.getImageData(0, 0, 1, 1).data].map((v) => (v /= 255) <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4);
                        return .2126 * r + .7152 * g + .0722 * b; };
                      return [...document.querySelectorAll('.k-reply-option')].map((o) => { const k = o.firstElementChild, s = getComputedStyle(k);
                        const a = k.getBoundingClientRect(), b = o.getBoundingClientRect();
                        return { key: k.textContent, bg: s.backgroundColor, ratio: (lum(s.color) + .05) / (lum(s.backgroundColor) + .05), inside: a.top >= b.top && a.bottom <= b.bottom }; });
                    }""", [theme, live])
                    self.assertEqual("".join(o["key"] for o in got), "ABCDEFGHI")
                    self.assertEqual(len({o["bg"] for o in got}), 9)
                    for o in got:
                        self.assertGreaterEqual(o["ratio"], 4.5, o)
                        self.assertTrue(o["inside"], o)


if __name__ == "__main__":
    unittest.main()
