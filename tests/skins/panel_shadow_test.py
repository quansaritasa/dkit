"""Every panel in the agent-reply demo carries the same outer shadow as its task list, in every skin.

The reply head, table and log used the lighter --k-shadow-xs while cards and task lists took --k-shadow-sm, so in soft
(and ink, where xs is none) they looked flat beside their neighbours. Inset layers (frames, geo's glow) are ignored.

Run: cd tests && python3 -m unittest panel_shadow_test   (needs playwright and Go)
"""
from server import Server

SKINS = ("classic", "geo", "soft", "dense", "ink", "wire", "terra", "arcade", "league", "pixel")
OUTER = r"""sel => [...document.querySelectorAll(sel)].map(e => getComputedStyle(e).boxShadow.split(/,(?![^(]*\))/)
  .map(l => l.trim()).filter(l => l !== 'none' && !l.includes('inset') && !l.startsWith('rgba(0, 0, 0, 0)')).join(', '))"""
INSET = r"""sel => [...document.querySelectorAll(sel)].map(e => getComputedStyle(e).boxShadow.includes('inset'))"""
PANELS = "#demo-reply :is(.k-reply-head, .k-table-wrap, .k-log, .k-tasks)"


class PanelShadow(Server):
    def tearDown(self):
        pass

    def test_reply_panels_match_task_list(self):
        for skin in SKINS:
            with self.subTest(skin=skin):
                page = self.browser.new_page(viewport={"width": 1280, "height": 900})
                try:
                    page.goto(self.url.replace("/#", f"/gallery.html?skin={skin}#"))
                    page.wait_for_selector("#demo-reply .k-log")
                    outer = page.evaluate(OUTER, PANELS)
                    self.assertGreaterEqual(len(outer), 4)
                    self.assertEqual(len(set(outer)), 1, f"{skin}: outer shadows differ: {outer}")
                    if skin == "geo":
                        self.assertTrue(all(page.evaluate(INSET, PANELS)), "geo: every reply panel needs the inner glow")
                finally:
                    page.close()

    def test_chat_log_leaves_room_for_bubble_shadow(self):
        """k-chat-log scrolls, so it clips at its padding edge: 8px cut the right side off the user's bubble shadow.
        Layout snaps to 1/64 px, so 16px of room can read 15.984; the check allows that rounding, not less room."""
        page = self.browser.new_page(viewport={"width": 1280, "height": 900})
        try:
            page.goto(self.url.replace("/#", "/gallery.html?skin=soft#"))
            page.wait_for_selector("#demo-chatbox .k-bubble-me")
            gap = page.evaluate("""() => { const l = document.querySelector('#demo-chatbox .k-chat-log'), b = l.querySelector('.k-bubble-me');
              return l.getBoundingClientRect().right - (l.offsetWidth - l.clientWidth) - b.getBoundingClientRect().right }""")
            self.assertGreaterEqual(gap, 16 - 1 / 32, "the user's bubble sits too close to the chat log's clipping edge")
            outer = page.evaluate(OUTER, "#demo-chatbox .k-bubble-me, #demo-reply .k-tasks")
            self.assertEqual(len(set(outer)), 1, f"bubble shadow differs from the panel shadow: {outer}")
        finally:
            page.close()

    def test_log_frame_matches_table(self):
        """k-log (the reply's code block) had no border, only the panel shadow: in classic that shadow is too faint to read
        as an edge and in wire it is none, so the block had no frame beside the bordered table. It now takes the same
        hairline as k-table-wrap. Geo draws both frames as an inset shadow instead."""
        css = r"""sel => [...document.querySelectorAll(sel)].map(e => { const s = getComputedStyle(e);
          return s.borderTopWidth + ' ' + s.borderTopStyle + ' ' + s.borderTopColor })"""
        for skin in SKINS:
            if skin == "geo":
                continue
            with self.subTest(skin=skin):
                page = self.browser.new_page(viewport={"width": 1280, "height": 900})
                try:
                    page.goto(self.url.replace("/#", f"/gallery.html?skin={skin}#"))
                    page.wait_for_selector("#demo-reply .k-log")
                    log, table = page.evaluate(css, "#demo-reply .k-log, #demo-reply .k-table-wrap")[:2]
                    self.assertEqual(log, table, f"{skin}: log frame {log} differs from table frame {table}")
                finally:
                    page.close()
