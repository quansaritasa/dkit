"""The gallery's AI chat panels: the scripted chat box streams, asks for approval, opens in a drawer; kit.reply renders.

Run: cd tests && python3 -m unittest gallery_chat_test   (needs playwright and Go)
"""
import unittest

from ui_test import Server


class GalleryChat(Server):
    def setUp(self):
        self.page = self.browser.new_page(viewport={"width": 1280, "height": 900})
        self.errors = []
        self.page.on("pageerror", lambda e: self.errors.append(str(e)))
        self.page.goto(self.url.replace("/#", "/gallery.html#"))
        self.page.wait_for_selector("#demo-chatbox .k-chat-input:not([disabled])")
        self.box = self.page.locator("#demo-chatbox")

    def tearDown(self):
        self.page.close()
        self.assertEqual(self.errors, [])

    def say(self, text):
        self.box.locator(".k-chat-input").fill(text)
        self.box.locator(".k-chat-input").press("Enter")

    def test_ask_streams_a_reply(self):
        self.assertEqual(self.box.locator(".k-chat-bot").count(), 1)  # stored history
        self.say("how does it work?")
        self.box.locator(".k-chat-tool").first.wait_for()
        self.box.locator(".k-chat-bot pre, .k-chat-bot code").first.wait_for(timeout=8000)
        self.box.locator("button:has-text('Send')").wait_for()

    def test_agent_asks_then_runs(self):
        self.box.locator("[data-mode=agent]").click()
        self.say("run the tests")
        self.box.locator(".k-chat-approval button:has-text('Allow')").click()
        self.box.locator(".k-chat-failed").wait_for(timeout=5000)
        self.box.locator(".k-chat-bot").first.wait_for(timeout=8000)

    def test_reply_and_drawer(self):
        reply = self.page.locator("#demo-reply .k-reply")
        for part in [".k-reply-head", ".k-reply-plan", ".k-table", ".k-reply-code", ".k-reply-choice", ".k-reply-end"]:
            self.assertEqual(reply.locator(part).count(), 1, part)
        self.page.click("#demo-chat-drawer")
        self.page.locator(".k-drawer .k-chat .k-chat-input:not([disabled])").wait_for()
        self.page.keyboard.press("Escape")


if __name__ == "__main__":
    unittest.main()
