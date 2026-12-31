"""chatbox: history, streaming, tools, approval, stop, errors, subject switching, system prompt editor.

Run: cd tests && python3 -m unittest chatbox_test   (needs playwright; no Go needed)
"""
import unittest

from kitpage import KitPage

MOUNT = """async () => {
  window.kit = await import('/kit/kit.js');
  document.body.innerHTML = '<div id="box" style="height:600px;width:600px"></div>';
  window.sent = []; window.answers = []; window.fail = ''; window.opened = 0;
  let prompt = 'default prompt', emit;
  const modes = () => [{ id: 'a', label: 'Repo', prompt, default: 'default prompt' }, { id: 'b', label: 'Run', prompt: 'p', default: 'p' }];
  window.backend = {
    modes: async () => modes(),
    open: async (mode, args) => { opened++; return { thread: mode + ':' + args.repo, busy: false,
      rows: args.repo === 'old' ? [{ role: 'user', text: 'earlier' }, { role: 'bot', text: 'reply' }] : [] }; },
    send: async (mode, args, text) => { if (fail) throw new Error(fail); sent.push([mode, args.repo, text]); },
    stop: async (t) => { emit({ kind: 'done', thread: t, stopped: true }); },
    approve: async (t, request, allow) => { answers.push([t, request, allow]); },
    reset: async () => {},
    setPrompt: async (mode, text) => { prompt = text || 'default prompt'; return modes(); },
    subscribe: (fn) => { emit = fn; return () => { emit = () => {}; }; },
  };
  window.emit = (ev) => emit(ev);
  window.chat = kit.chatbox(box, { backend, args: (mode) => mode === 'b' ? 'Pick a run first.' : { repo: 'x' } });
}"""


class Chatbox(KitPage):
    def setUp(self):
        super().setUp()
        self.page.evaluate(MOUNT)
        self.page.wait_for_selector(".k-chat-input:not([disabled])")
        self.log = self.page.locator(".k-chat-log")

    def say(self, text):
        self.page.fill(".k-chat-input", text)
        self.page.press(".k-chat-input", "Enter")

    def emit(self, **ev):
        self.page.evaluate("(e) => emit(e)", {"thread": "a:x", **ev})

    def test_reply_streams_with_tools(self):
        self.say("hi")
        self.assertEqual(self.page.evaluate("sent"), [["a", "x", "hi"]])
        self.assertTrue(self.page.locator("button:has-text('Stop')").is_visible())
        self.emit(kind="delta", text="hel")
        self.emit(kind="delta", text="lo")
        self.emit(kind="delta", thread="other", text="not mine")
        self.emit(kind="tool", id="t1", name="Bash", text="ls")
        self.emit(kind="tool_end", id="t1", failed=True)
        self.emit(kind="done", text="hello")
        self.assertEqual(self.page.locator(".k-chat-bot").all_inner_texts(), ["hello"])
        self.assertEqual(self.page.locator(".k-chat-failed").count(), 1)
        self.assertTrue(self.page.locator("button:has-text('Send')").is_visible())

    def test_approval(self):
        self.say("add it")
        self.emit(kind="approval", request="r1", name="Bash", text="dgo add <b>x</b>")
        self.assertEqual(self.page.locator(".k-chat-cmd").inner_text(), "dgo add <b>x</b>")
        card = self.page.locator(".k-chat-approval")
        self.assertEqual(card.locator("button").all_inner_texts(), ["Deny", "Allow"])
        gap = card.evaluate("(c) => c.getBoundingClientRect().right - c.querySelector('.k-btn-primary').getBoundingClientRect().right")
        self.assertLess(gap, 20)  # the buttons sit at the card's right edge
        self.page.click("button:has-text('Allow')")
        self.page.wait_for_selector("text=Allowed")
        self.assertEqual(self.page.evaluate("answers"), [["a:x", "r1", True]])

    def test_stop(self):
        self.say("go")
        self.page.click("button:has-text('Stop')")
        self.assertIn("Stopped.", self.log.inner_text())

    def test_send_error_keeps_text(self):
        self.page.evaluate("fail = 'the agent is still replying'")
        self.say("hi")
        self.page.wait_for_selector(".k-alert")
        self.assertEqual(self.page.input_value(".k-chat-input"), "hi")

    def test_shift_enter_does_not_send(self):
        self.page.fill(".k-chat-input", "a")
        self.page.press(".k-chat-input", "Shift+Enter")
        self.assertEqual(self.page.evaluate("sent"), [])

    def test_blocked_mode_and_subject_switch(self):
        self.page.click("button:has-text('Run')")
        self.assertIn("Pick a run first.", self.log.inner_text())
        self.assertTrue(self.page.locator(".k-chat-input").is_disabled())
        self.page.click("button:has-text('Repo')")
        self.page.wait_for_selector(".k-chat-input:not([disabled])")
        n = self.page.evaluate("opened")
        self.page.evaluate("chat.show({})")  # same subject: no reload
        self.assertEqual(self.page.evaluate("opened"), n)
        self.page.evaluate("chat.show({ args: { repo: 'old' } })")
        self.page.wait_for_selector("text=earlier")

    def test_edit_system_prompt(self):
        self.page.click("[aria-label='System prompt']")
        box = self.page.locator(".k-chat-prompt")
        self.assertEqual(box.input_value(), "default prompt")
        box.fill("be brief")
        self.page.click("dialog button:has-text('Save')")
        self.page.click("[aria-label='System prompt']")
        self.assertEqual(box.input_value(), "be brief")
        self.page.click("dialog button:has-text('Reset to default')")
        self.page.click("[aria-label='System prompt']")
        self.assertEqual(box.input_value(), "default prompt")
        self.page.click("dialog button:has-text('Cancel')")


    def test_escape_in_the_prompt_editor_leaves_the_drawer_open(self):
        self.page.evaluate("(box.style.width = '100%', box.style.height = '400px', kit.drawer({ body: box, side: 'right', width: '36rem' }))")
        self.page.click("[aria-label='System prompt']")
        self.page.keyboard.press("Escape")
        self.page.wait_for_selector("dialog.k-dialog", state="detached")
        self.page.wait_for_timeout(400)  # longer than the drawer's close animation
        self.assertEqual(self.page.locator(".k-drawer").count(), 1)


    def test_fills_a_drawer_without_scrolling_its_title_away(self):
        self.page.evaluate("(box.style.cssText = '', kit.drawer({ title: 'Chat', body: box, side: 'right', width: '36rem' }))")
        self.page.wait_for_timeout(400)
        over, head = self.page.evaluate("""() => { const p = document.querySelector('.k-drawer');
          return [p.scrollHeight - p.clientHeight, p.querySelector('.k-win-head').getBoundingClientRect().top]; }""")
        self.assertLessEqual(over, 1)
        self.assertGreaterEqual(head, 0)

    def test_scroll_stays_pinned_after_async_markdown(self):
        self.page.evaluate("""() => { window.MdEditor = { mount: async (n, text) => {
          await new Promise((r) => setTimeout(r, 50));
          n.innerHTML = text.split('\\n').map((l) => '<p style="height:60px">' + l + '</p>').join(''); } }; }""")
        lines = "\n".join(f"line {i}" for i in range(40))
        self.emit(kind="delta", text=lines)
        self.page.wait_for_timeout(400)
        gap = self.page.evaluate("() => { const l = document.querySelector('.k-chat-log'); return l.scrollHeight - l.scrollTop - l.clientHeight; }")
        self.assertGreater(self.page.evaluate("document.querySelector('.k-chat-log').scrollHeight"), 600)
        self.assertLess(gap, 5)

    def test_null_rows_and_prompt_id(self):
        self.page.evaluate("""() => { backend.open = async () => ({ thread: 'a:x', busy: false, rows: null }); }""")
        self.page.evaluate("() => { chat.show({ args: { repo: 'n' } }); }")
        self.page.wait_for_selector(".k-chat-input:not([disabled])")
        self.assertEqual(self.page.locator(".k-chat-error, [role=alert]").count(), 0)

    def test_send_uses_the_loaded_args(self):
        self.page.evaluate("() => { window.cur = { repo: 'x' }; chat.show({ args: () => cur }); }")
        self.page.wait_for_selector(".k-chat-input:not([disabled])")
        self.page.evaluate("() => { cur = { repo: 'changed' }; }")
        self.say("hi")
        self.assertEqual(self.page.evaluate("sent"), [["a", "x", "hi"]])

    def test_new_chat_disables_controls_while_resetting(self):
        self.page.evaluate("() => { backend.reset = () => new Promise((r) => { window.done = r; }); }")
        self.page.click("[aria-label='New chat']")
        self.assertTrue(self.page.locator(".k-chat-input").is_disabled())
        self.page.evaluate("() => done()")
        self.page.wait_for_selector(".k-chat-input:not([disabled])")


if __name__ == "__main__":
    unittest.main()
