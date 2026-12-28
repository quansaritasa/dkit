"""kit.tiles API: split, close, setLayout, layout(), pane identity, onChange / change detail.

Run: cd tests && python3 -m unittest widgets.tiles.ops_test   (needs playwright)
"""
from kitpage import KitPage

MOUNT = """async (layout) => {
  const kit = await import('/kit/kit.js');
  document.body.innerHTML = '<div id="t" style="width:800px;height:400px"></div>';
  window.log = []; window.events = [];
  const t = kit.tiles(document.getElementById('t'), { layout, onChange: (l) => log.push(l) });
  document.getElementById('t').addEventListener('change', (e) => events.push(e.detail));
  window.t = t;
}"""


class TilesOps(KitPage):
    def mount(self, layout=None):
        self.page.set_viewport_size({"width": 1100, "height": 700})
        self.page.goto(self.url)
        self.page.add_style_tag(content=".k-tiles-grip::after { transition: none !important }")
        self.page.evaluate(MOUNT, layout)

    def ev(self, js):
        return self.page.evaluate(js)

    def test_default_is_one_main_pane(self):
        self.mount()
        self.assertEqual(self.ev("t.layout()"), {"id": "main"})
        self.assertTrue(self.ev("t.pane('main').classList.contains('k-tiles-pane')"))
        self.assertIsNone(self.ev("t.pane('nope')"))

    def test_split_right_and_down(self):
        self.mount()
        self.assertTrue(self.ev("t.split('main', 'right', 'b')"))
        self.assertEqual(self.ev("t.layout()"), {"dir": "row", "sizes": [0.5, 0.5], "children": [{"id": "main"}, {"id": "b"}]})
        self.assertTrue(self.ev("t.split('b', 'down', 'c')"))
        lay = self.ev("t.layout()")
        self.assertEqual(lay["children"][1]["dir"], "col")
        self.assertEqual(self.ev("document.querySelectorAll('.k-tiles-pane').length"), 3)

    def test_split_same_direction_flattens(self):
        self.mount()
        self.ev("t.split('main', 'right', 'b')")
        self.ev("t.split('b', 'right', 'c')")
        self.assertEqual(self.ev("t.layout()"), {"dir": "row", "sizes": [0.5, 0.25, 0.25], "children": [{"id": "main"}, {"id": "b"}, {"id": "c"}]})

    def test_refused_splits_return_false(self):
        self.mount()
        self.assertFalse(self.ev("t.split('zz', 'right', 'b')"))
        self.assertFalse(self.ev("t.split('main', 'right', 'main')"))
        self.assertFalse(self.ev("t.split('main', 'right', '')"))
        self.assertEqual(self.ev("log.length"), 0)

    def test_close_collapses_and_merges(self):
        self.mount()
        self.ev("t.split('main', 'right', 'b'); t.split('main', 'down', 'c')")
        self.assertTrue(self.ev("t.close('c')"))
        self.assertEqual(self.ev("t.layout()"), {"dir": "row", "sizes": [0.5, 0.5], "children": [{"id": "main"}, {"id": "b"}]})
        self.ev("t.split('b', 'down', 'd')")
        self.ev("t.close('main')")
        self.assertEqual(self.ev("t.layout()")["dir"], "col")

    def test_close_keeps_sibling_ratios(self):
        self.mount({"dir": "row", "sizes": [1, 2, 1], "children": [{"id": "a"}, {"id": "b"}, {"id": "c"}]})
        self.ev("t.close('a')")
        self.assertEqual(self.ev("t.layout()")["sizes"], [0.6667, 0.3333])

    def test_last_pane_refused(self):
        self.mount()
        self.assertFalse(self.ev("t.close('main')"))
        self.assertFalse(self.ev("t.close('zz')"))
        self.assertEqual(self.ev("t.layout()"), {"id": "main"})

    def test_invalid_trees_throw(self):
        self.mount()
        for bad in ["{dir:'x',children:[{id:'a'}]}", "{dir:'row',children:[]}", "{dir:'row',children:[{id:'a'},{id:'a'}]}",
                    "{dir:'row',children:[{id:'a'},{id:2}]}", "{dir:'row',sizes:[0,1],children:[{id:'a'},{id:'b'}]}", "{}"]:
            self.assertTrue(self.ev("(() => { try { t.setLayout(%s); return false; } catch (e) { return e instanceof Error; } })()" % bad), bad)

    def test_layout_round_trips_json(self):
        self.mount()
        self.ev("t.split('main', 'right', 'b'); t.split('b', 'down', 'c')")
        same = self.ev("(() => { const a = t.layout(); const j = JSON.parse(JSON.stringify(a)); t.setLayout(j); return JSON.stringify(t.layout()) === JSON.stringify(a); })()")
        self.assertTrue(same)

    def test_panes_keep_identity_and_content(self):
        self.mount()
        self.ev("t.pane('main').textContent = 'hello'; window.p = t.pane('main')")
        self.ev("t.split('main', 'right', 'b'); t.split('main', 'down', 'c'); t.close('c')")
        self.assertTrue(self.ev("t.pane('main') === p && p.isConnected"))
        self.assertEqual(self.ev("p.textContent"), "hello")
        self.ev("t.close('b')")
        self.assertIsNone(self.ev("t.pane('b')"))

    def test_onchange_and_event_detail(self):
        self.mount()
        self.ev("t.split('main', 'right', 'b')")
        self.assertEqual(self.ev("log.length"), 1)
        self.assertEqual(self.ev("log[0]"), self.ev("t.layout()"))
        self.assertEqual(self.ev("events[0]"), self.ev("t.layout()"))
        self.ev("t.close('b')")
        self.assertEqual(self.ev("events.length"), 2)

    def test_set_layout_fires_nothing(self):
        self.mount()
        self.ev("t.setLayout({dir:'col', children:[{id:'x'},{id:'y'}]})")
        self.assertEqual(self.ev("log.length + events.length"), 0)
        self.assertEqual(self.ev("t.layout().sizes"), [0.5, 0.5])
        self.assertIsNone(self.ev("t.pane('main')"))
