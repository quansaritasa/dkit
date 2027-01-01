"""One regression per test from the repo audit: store, table, drawer, scatter, palette, dialog, settings, vtable, transport, tree, forced colours.

    python3 -m unittest tests.kit.audit_regressions_test
"""
import unittest

from kitpage import KitPage


class AuditRegressions(KitPage):
    def run_js(self, body):
        """Run an async function body with `kit` bound to kit.js; returns what the body returns."""
        return self.page.evaluate("async () => { const kit = await import('/kit/kit.js');\n" + body + "\n}")

    def test_store_del_removes_the_key(self):
        got = self.run_js("kit.store.set('k-test-del', 42); kit.store.del('k-test-del'); return kit.store.get('k-test-del', 'gone');")
        self.assertEqual(got, "gone")

    def test_clickable_row_ignores_child_button_click_and_enter(self):
        hits = self.run_js("""let rowHits = 0;
          const tbl = kit.table(
            [{ key: 'name', label: 'Name', format: () => kit.btn('', null, 'Act') }, { key: 'val', label: 'Val' }],
            [{ name: 'A', val: 'plain' }], { onRow: () => { rowHits++; } });
          document.body.replaceChildren(tbl);
          const childBtn = tbl.querySelector('tbody button');
          childBtn.click();
          childBtn.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
          const afterBtn = rowHits;
          tbl.querySelectorAll('tbody td')[1].click();
          return [afterBtn, rowHits];""")
        self.assertEqual(hits, [0, 1])

    def test_titleless_drawer_heading_has_no_id(self):
        got = self.run_js("""const drw = kit.drawer({ body: 'hi' });
          const id = drw.el.querySelector('.k-win-title').getAttribute('id');
          drw.close();
          return id;""")
        self.assertIsNone(got)

    def test_scatter_skips_null_and_nan_points_with_auto_ymin(self):
        count, cy = self.run_js("""const host = document.createElement('div');
          host.style.width = '300px';
          document.body.replaceChildren(host);
          const ch = kit.chart(host, { type: 'scatter', yMin: 'auto', series: [{ name: 'S', data: [null, { x: 10, y: 20 }, { x: NaN, y: 30 }] }] });
          const dots = host.querySelectorAll('circle.k-chart-dot');
          const out = [dots.length, Number(dots[0].getAttribute('cy'))];
          ch.destroy();
          return out;""")
        self.assertEqual(count, 1)
        self.assertTrue(0 <= cy <= 220, f"dot cy {cy} is outside the plot")

    def test_palette_recovers_when_items_or_render_throws(self):
        got = self.run_js("""let threw1 = false, threw2 = false;
          try { await kit.palette({ items: () => { throw new Error('boom'); } }); } catch { threw1 = true; }
          try { await kit.palette({ items: [{ id: 'bad', label: { toLowerCase() { throw new Error('bad-label'); } } }] }); } catch { threw2 = true; }
          const leaked = document.querySelectorAll('.k-palette').length;
          const p = kit.palette({ items: [{ id: '1', label: 'Ok' }] });
          const open = document.querySelectorAll('.k-palette').length;
          document.querySelector('.k-palette').dispatchEvent(new Event('cancel', { cancelable: true }));
          await p;
          return { threw1, threw2, leaked, open };""")
        self.assertEqual(got, {"threw1": True, "threw2": True, "leaked": 0, "open": 1})

    def test_movable_dialog_is_labelled_by_its_title(self):
        got = self.run_js("""const dp = kit.dialog({ title: 'MoveMe', body: 'x', movable: true });
          const dlg = document.querySelector('dialog.k-dialog');
          const lbl = document.getElementById(dlg.getAttribute('aria-labelledby'));
          dlg.dispatchEvent(new Event('cancel', { cancelable: true }));
          await dp;
          return lbl && lbl.textContent;""")
        self.assertEqual(got, "MoveMe")

    def test_settings_search_tears_down_each_section_once(self):
        got = self.run_js("""let a = 0, b = 0;
          const sw = kit.settings({ sections: [
            { id: 'a', label: 'Alpha', render: () => kit.settingsRow('FindMe', 'desc', ''), destroy: () => { a++; } },
            { id: 'b', label: 'Beta', render: () => kit.settingsRow('Other', 'desc', ''), destroy: () => { b++; } },
          ] });
          const input = sw.el.querySelector('input[type="search"]');
          input.value = 'FindMe';
          input.dispatchEvent(new Event('input'));
          await new Promise(r => setTimeout(r, 120));
          const afterSearch = [a, b];
          sw.close();
          return { afterSearch, afterClose: [a, b] };""")
        self.assertEqual(got, {"afterSearch": [1, 0], "afterClose": [2, 1]})

    def test_vtable_editor_click_stays_open_and_empty_rows_clear_active_descendant(self):
        got = self.run_js("""const vt = kit.vtable([{ key: 'n', label: 'N', editable: true }], [{ n: 'hi' }]);
          vt.style.height = '200px';
          document.body.replaceChildren(vt);
          await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
          vt.querySelector('.k-vtable-cell').dispatchEvent(new MouseEvent('dblclick', { bubbles: true }));
          const ed = vt.querySelector('.k-vtable-editor');
          if (ed) ed.click();
          const editors = vt.querySelectorAll('.k-vtable-editor').length;
          vt.setRows([]);
          const ad = vt.querySelector('.k-vtable-body').getAttribute('aria-activedescendant');
          vt.destroy();
          return { editors, ad };""")
        self.assertEqual(got, {"editors": 1, "ad": None})

    def test_sse_framing_split_crlf_cr_only_multiline_and_eof(self):
        got = self.run_js(r"""const enc = new TextEncoder();
          const chunks = ['data: {"name":"ev","data":1}\r', '\n\r\ndata: {"name":"ev","data":2}\r\r',
            'data: {"name":"ev",\ndata: "data":3}\n\n', 'data: {"name":"ev","data":4}'];
          window.fetch = async () => new Response(new ReadableStream({
            start(c) { for (const s of chunks) c.enqueue(enc.encode(s)); c.close(); },
          }), { status: 200, headers: { 'Content-Type': 'text/event-stream' } });
          const got = [];
          const ht = kit.httpTransport('');
          kit.setTransport(ht);
          const off = kit.on('ev', (d) => got.push(d));
          await new Promise(r => setTimeout(r, 40));
          off();
          ht.close();
          return got;""")
        self.assertEqual(got, [1, 2, 3, 4])

    def test_transport_without_listen_and_reset_do_not_throw(self):
        got = self.run_js("""kit.setTransport({ name: 'nolisten', call: async () => 1 });
          const off = kit.on('x', () => {});
          await new Promise(r => setTimeout(r, 10));
          off();
          const before = await kit.transportName();
          kit.setTransport(null);  // back to detection: the bare test page has no backend
          const after = await kit.transportName().catch((e) => e.message);
          return { before, after };""")
        self.assertEqual(got["before"], "nolisten")
        self.assertIn("no backend found", got["after"])

    def test_tree_ignores_stale_lazy_error_and_action_dblclick(self):
        got = self.run_js("""let rejectLazy, errors = 0;
          const tr = kit.tree([{ id: 'r', label: 'Root', lazy: true }], {
            toggleOnClick: false,
            load: () => new Promise((_, rej) => { rejectLazy = rej; }),
            onError: () => { errors++; },
            actions: () => [kit.btn('sm', null, 'Act')],
          });
          tr.style.height = '120px';
          document.body.replaceChildren(tr);
          await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
          tr.expand('r');
          tr.setNodes([{ id: 'r2', label: 'New', children: [{ id: 'c', label: 'Child' }] }]);
          rejectLazy(new Error('stale'));
          await new Promise(r => setTimeout(r, 10));
          tr.querySelector('.k-tree-actions button').dispatchEvent(new MouseEvent('dblclick', { bubbles: true }));
          const expanded = tr.querySelector('.k-tree-item').getAttribute('aria-expanded');
          tr.destroy();
          return { errors, expanded };""")
        self.assertEqual(got, {"errors": 0, "expanded": "false"})

    def test_forced_colors_styles_webkit_progress_value(self):
        sels = self.page.evaluate("""() => {
          const rules = [...document.styleSheets].flatMap(sh => {
            try { return [...sh.cssRules].flatMap(r => r.styleSheet ? [...r.styleSheet.cssRules] : [r]); } catch { return []; }
          });
          const fc = rules.find(r => r.conditionText && r.conditionText.includes('forced-colors'));
          return fc ? [...fc.cssRules].map(r => r.selectorText) : null;
        }""")
        self.assertIsNotNone(sels, "no forced-colors block in kit.css")
        self.assertIn(".k-progress::-webkit-progress-value", sels)


if __name__ == "__main__":
    unittest.main()
