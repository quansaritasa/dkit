"""bubble: text size, tip side and spot (at, center, end), grow-in origin, typing dots then text, .say().

Run: cd tests && python3 -m unittest bubble_test   (needs playwright; no Go needed)
"""
import unittest

from kitpage import KitPage

MOUNT = """async () => {
  window.kit = await import('/kit/kit.js');
  document.body.innerHTML = '<div id="box" style="width:600px;padding:40px"></div>';
  // tip(b) -> where the tip's center sits relative to the bubble's border box, plus its side.
  window.tip = (b) => {
    const r = b.getBoundingClientRect(), s = getComputedStyle(b, '::before');
    return { content: s.content, left: parseFloat(s.left), top: parseFloat(s.top), w: r.width, h: r.height };
  };
  window.add = (o) => box.appendChild(kit.bubble(Object.assign({ text: 'Hello there, this is a bubble' }, o)));
}"""

OWN_DARK_SURFACE = {"terra": "rgb(38, 43, 71)", "arcade": "rgb(34, 29, 61)", "league": "rgb(31, 47, 54)", "pixel": "rgb(43, 42, 36)"}


class Bubble(KitPage):
    def setUp(self):
        super().setUp()
        self.page.evaluate(MOUNT)

    def tip(self, opts):
        return self.page.evaluate("(o) => { const b = add(o); b.getAnimations().forEach((a) => a.finish()); return tip(b); }", opts)

    def test_text_size_matches_task_row(self):
        sizes = "() => { const b = add({}), t = document.createElement('li'); t.className = 'k-task'; t.textContent = 'step'; box.appendChild(t); return [getComputedStyle(b).fontSize, getComputedStyle(t).fontSize]; }"
        b, t = self.page.evaluate(sizes)
        self.assertEqual(b, t)  # a chat reads at one size: bubble and step row share --k-ctl-fs
        self.page.evaluate("document.documentElement.style.setProperty('--k-ctl-fs', '11px')")
        b, t = self.page.evaluate(sizes)
        self.assertEqual((b, t), ("11px", "11px"))
        self.page.evaluate("document.documentElement.style.setProperty('--k-bubble-fs', '20px')")
        self.assertEqual(self.page.evaluate("() => getComputedStyle(add({})).fontSize"), "20px")

    def test_chat_bg_recolours_reply_tables(self):
        """A kit.reply table follows --k-chat-bg in every skin; a table outside a reply keeps its skin's fill."""
        fills = """([skin, bg]) => {
          const root = document.documentElement;
          root.dataset.theme = 'light';
          skin ? root.dataset.skin = skin : delete root.dataset.skin;
          bg ? root.style.setProperty('--k-chat-bg', bg) : root.style.removeProperty('--k-chat-bg');
          box.innerHTML = '<div class="k-reply"><div class="k-table-wrap"></div></div><div class="k-table-wrap"></div>';
          return [...box.querySelectorAll('.k-table-wrap')].map((n) => getComputedStyle(n).backgroundColor);
        }"""
        for skin in ["", "geo", "soft", "dense", "ink", "wire", "terra", "arcade", "league", "pixel"]:
            with self.subTest(skin=skin):
                plain = self.page.evaluate(fills, [skin, ""])
                self.assertEqual(plain[0], "rgba(0, 0, 0, 0)" if skin == "wire" else "rgb(255, 255, 255)")
                self.assertEqual(self.page.evaluate(fills, [skin, "rgb(1, 2, 3)"]), ["rgb(1, 2, 3)", plain[1]])

    def test_chat_bg_recolours_every_ai_panel(self):
        """--k-chat-bg reaches the bubble, the markdown bubble and the reply plan in every skin; by default they are white (the surface on a dark theme), but Wire keeps its own fill."""
        fills = """([skin, bg, theme]) => {
          const root = document.documentElement;
          root.dataset.theme = theme || 'light';
          skin ? root.dataset.skin = skin : delete root.dataset.skin;
          bg ? root.style.setProperty('--k-chat-bg', bg) : root.style.removeProperty('--k-chat-bg');
          box.innerHTML = '<div class="k-bubble"></div><div class="md-view md-editor k-bubble"></div><ul class="k-tasks k-reply-plan"></ul><div class="k-bubble k-bubble-me"></div><ul class="k-tasks"></ul>';
          return [...box.children].map((n) => getComputedStyle(n).backgroundColor);
        }"""
        for skin in ["", "geo", "soft", "dense", "ink", "wire", "terra", "arcade", "league", "pixel"]:
            with self.subTest(skin=skin):
                plain = self.page.evaluate(fills, [skin, ""])
                if skin == "wire":
                    self.assertEqual(plain[2], plain[4])  # unset: the plan looks like any task list
                    self.assertEqual(plain[1], "rgba(0, 0, 0, 0)")
                else:
                    self.assertEqual(plain[:3], ["rgb(255, 255, 255)"] * 3)
                    self.assertEqual(self.page.evaluate(fills, [skin, "", "sage"])[:3], ["rgb(255, 255, 255)"] * 3)
                    dark = OWN_DARK_SURFACE.get(skin, "rgb(24, 35, 56)")  # these skins set their own dark --k-surface
                    self.assertEqual(self.page.evaluate(fills, [skin, "", "midnight"])[:3], [dark] * 3)  # its --k-surface
                own = self.page.evaluate(fills, [skin, "rgb(1, 2, 3)"])
                self.assertEqual(own[:3], ["rgb(1, 2, 3)"] * 3)
                self.assertEqual(own[3:], plain[3:])  # my bubble and other task lists stay

    def test_no_tip_by_default(self):
        self.assertEqual(self.tip({})["content"], "none")

    def test_sides_and_spots(self):
        rem = self.page.evaluate("parseFloat(getComputedStyle(document.documentElement).fontSize)")
        edge = self.page.evaluate("(() => { const b = add({ tip: 'bottom' }); return parseFloat(getComputedStyle(b).borderTopLeftRadius) + parseFloat(getComputedStyle(b, '::before').width) * .7072; })()")
        t = self.tip({"tip": "bottom"})  # default spot: nearest the left corner, on the outer bottom edge
        self.assertAlmostEqual(t["left"], edge, delta=0.5)
        self.assertAlmostEqual(t["top"], t["h"] - 1, delta=0.5)  # padding box height + 1px = outer edge
        t = self.tip({"tip": "top", "at": "center"})
        self.assertAlmostEqual(t["left"], (t["w"] - 2) / 2, delta=0.5)
        self.assertAlmostEqual(t["top"], -1, delta=0.5)
        tall = "Hello there, this is a bubble. " * 8  # several lines, so a side spot is not clamped
        t = self.tip({"text": tall, "tip": "left", "at": "30%"})
        self.assertAlmostEqual(t["top"], (t["h"] - 2) * 0.3, delta=0.5)
        self.assertAlmostEqual(t["left"], -1, delta=0.5)
        t = self.tip({"text": tall, "tip": "right", "at": "2rem", "end": True})
        self.assertAlmostEqual(t["top"], t["h"] - 2 - 2 * rem, delta=0.5)
        self.assertAlmostEqual(t["left"], t["w"] - 1, delta=0.5)

    def test_tip_stays_off_the_rounded_corners(self):
        # edge = radius + half the tip's diagonal: the tip's base must sit on the straight part of the edge.
        edge = self.page.evaluate("(() => { const b = add({ tip: 'bottom' }); return parseFloat(getComputedStyle(b).borderTopLeftRadius) + parseFloat(getComputedStyle(b, '::before').width) * .7072; })()")
        for o in ({"tip": "left", "at": "30%", "text": "Hi"}, {"tip": "right", "end": True, "text": "Hi"}, {"tip": "top", "at": "2px"}, {"tip": "bottom", "at": "1px", "end": True}):
            t = self.tip(o)
            side = t["h"] - 2 if o["tip"] in ("left", "right") else t["w"] - 2
            spot = t["top"] if o["tip"] in ("left", "right") else t["left"]
            self.assertGreaterEqual(side, 2 * edge - 0.5, o)  # one line still leaves room for the tip
            self.assertGreaterEqual(spot, edge - 0.5, o)
            self.assertLessEqual(spot, side - edge + 0.5, o)

    def test_grow_in_starts_at_the_tip(self):
        origin = self.page.evaluate("getComputedStyle(add({ tip: 'top', at: '2rem' })).transformOrigin")
        self.assertEqual(origin.split()[:2], ["32px", "0px"])
        origin = self.page.evaluate("(() => { const b = add({ me: true }); return [getComputedStyle(b).transformOrigin, b.offsetWidth]; })()")
        self.assertAlmostEqual(float(origin[0].split()[0][:-2]), origin[1], delta=1)

    def test_typing_then_text(self):
        self.page.evaluate("window.b = add({ text: 'Done', typing: 150 })")
        self.assertEqual(self.page.evaluate("b.querySelectorAll('i').length"), 3)
        self.assertEqual(self.page.evaluate("b.getAttribute('aria-busy')"), "true")
        self.assertEqual(self.page.evaluate("b.querySelector('.k-sr-only').textContent"), "Typing")
        self.page.wait_for_function("b.textContent === 'Done'")
        self.assertEqual(self.page.evaluate("[b.classList.contains('k-bubble-typing'), b.hasAttribute('aria-busy'), b.classList.contains('k-bubble-in')]"), [False, False, True])

    def test_say_replays_grow_in(self):
        state = "b.getAnimations().filter((a) => a.animationName === 'k-bubble-in').map((a) => a.playState)"
        self.page.evaluate("window.b = add({ typing: true }); b.getAnimations().forEach((a) => a.finish())")
        self.assertEqual(self.page.evaluate(state), ["finished"])
        self.page.evaluate("b.say('Hi')")
        self.assertEqual(self.page.evaluate("b.textContent"), "Hi")
        self.assertEqual(self.page.evaluate(state), ["running"])

    def test_delay_holds_it_hidden(self):
        op = self.page.evaluate("getComputedStyle(add({ delay: 5000 })).opacity")
        self.assertEqual(op, "0")


if __name__ == "__main__":
    unittest.main()
