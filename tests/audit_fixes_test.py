"""Regression tests for runtime, security, CSS, and accessibility fixes from the repo audit.

    python3 -m unittest discover -s tests -p "audit_fixes_test.py"
"""
import unittest

from kitpage import KitPage


class AuditFixes(KitPage):
    def test_float_resize_and_document_scroll_close_without_error(self):
        errors = []
        self.page.on("pageerror", lambda e: errors.append(str(e)))
        closed = self.page.evaluate("""async () => {
          const kit = await import('/kit/kit.js');
          const b = kit.btn('', null, 'Open');
          document.body.style.minHeight = '200vh';
          document.body.replaceChildren(b);
          const p = kit.menu(b, [{ label: 'One', value: 1 }]);
          window.dispatchEvent(new Event('resize'));
          const r1 = await p;
          const p2 = kit.menu(b, [{ label: 'Two', value: 2 }]);
          await new Promise(r => setTimeout(r, 10));
          document.dispatchEvent(new Event('scroll'));
          const r2 = await p2;
          return [r1, r2, document.querySelectorAll('.k-menu').length];
        }""")
        self.assertEqual(errors, [])
        self.assertEqual(closed, [None, None, 0])

    def test_menu_and_popover_open_in_top_layer_inside_modal_dialog(self):
        ok = self.page.evaluate("""async () => {
          const kit = await import('/kit/kit.js');
          const trigger = kit.btn('', null, 'Pick');
          const p = kit.dialog({ title: 'Modal', body: trigger });
          const mp = kit.menu(trigger, [{ label: 'A', value: 'a' }]);
          const m = document.querySelector('.k-menu');
          const inTop = m && m.matches(':popover-open');
          m.querySelector('.k-menu-item').click();
          const chosen = await mp;
          document.querySelector('.k-dialog .k-dialog-foot button').click();
          await p;
          return [inTop, chosen];
        }""")
        self.assertEqual(ok, [True, "a"])

    def test_security_filter_css_injection_and_icon_proto_lookup(self):
        res = self.page.evaluate("""async () => {
          const kit = await import('/kit/kit.js');
          const f = kit.filter({ groups: [{ id: 'g', label: 'G', options: [{ label: 'X', value: 'x', color: 'red;position:fixed;inset:0' }] }] });
          document.body.replaceChildren(f);
          const dot = f.querySelector('.k-filter-dot');
          const pos = getComputedStyle(dot).position;
          const ico = kit.icon('toString');
          const ib = kit.iconBtn('flat', 'x', 'Close', { attrs: { 'data-tip-pos': 'bottom' } });
          return [pos, ico.innerHTML.includes('native code'), ib.dataset.tip, ib.dataset.tipPos];
        }""")
        self.assertEqual(res, ["static", False, "Close", "bottom"])

    def test_chart_large_equal_values_no_hang_and_calendar_today_reenables_title(self):
        res = self.page.evaluate("""async () => {
          const kit = await import('/kit/kit.js');
          const host = document.createElement('div');
          host.style.width = '400px';
          document.body.replaceChildren(host);
          const c = kit.chart(host, { type: 'line', labels: ['a', 'b'], series: [{ name: 's', data: [1e20, 1e20] }] });
          const hasSvg = !!host.querySelector('svg');
          c.destroy();
          const cal = kit.calendar({ value: '2026-06-15' });
          document.body.replaceChildren(cal);
          const title = cal.querySelector('.k-calendar-title');
          title.click(); // months
          title.click(); // years (disables title)
          const disabledInYears = title.disabled;
          cal.querySelector('[aria-label="Today"]').click();
          return [hasSvg, disabledInYears, title.disabled];
        }""")
        self.assertEqual(res, [True, True, False])

    def test_popover_singleton_and_escape_restores_focus_and_win_nested_escape(self):
        res = self.page.evaluate("""async () => {
          const kit = await import('/kit/kit.js');
          const a1 = kit.btn('', null, 'A1');
          const a2 = kit.btn('', null, 'A2');
          document.body.replaceChildren(a1, a2);
          kit.popover(a1, 'P1');
          kit.popover(a2, 'P2');
          const count = document.querySelectorAll('.k-popover').length;
          document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
          const restored = document.activeElement === a2;
          const w = kit.win({ title: 'Parent', body: 'hi', modal: true });
          const ariaModal = w.el.getAttribute('aria-modal');
          const dp = kit.dialog({ title: 'Child', body: 'nested' });
          document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
          const winStillOpen = w.el.isConnected;
          document.querySelector('dialog.k-dialog').dispatchEvent(new Event('cancel', { cancelable: true }));
          await dp;
          w.close();
          return [count, restored, ariaModal, winStillOpen];
        }""")
        self.assertEqual(res, [1, True, "true", True])

    def test_css_mac_square_padding_data_tip_position_and_defined_radius(self):
        res = self.page.evaluate("""() => {
          document.documentElement.dataset.os = 'mac';
          const sq = document.createElement('button');
          sq.className = 'k-btn k-btn-square';
          const fab = document.createElement('button');
          fab.className = 'k-btn k-fab';
          fab.dataset.tip = 'Add';
          const qr = document.createElement('div');
          qr.className = 'k-remote-qr';
          document.body.replaceChildren(sq, fab, qr);
          return [
            getComputedStyle(sq).paddingLeft,
            getComputedStyle(fab).position,
            parseFloat(getComputedStyle(qr).borderRadius) > 0,
          ];
        }""")
        self.assertEqual(res, ["0px", "fixed", True])

    def test_skin_geo_neutral_button_visible_and_spinner_cyan(self):
        res = self.page.evaluate("""() => {
          document.documentElement.dataset.theme = 'dark';
          document.documentElement.dataset.skin = 'geo';
          const b = document.createElement('button');
          b.className = 'k-btn k-btn-neutral';
          b.textContent = 'Neutral';
          const pag = document.createElement('nav');
          pag.className = 'k-pagination';
          const cur = document.createElement('button');
          cur.className = 'k-btn';
          cur.setAttribute('aria-current', 'page');
          cur.textContent = '5';
          pag.append(cur);
          const sp = document.createElement('span');
          sp.className = 'k-spinner';
          document.body.replaceChildren(b, pag, sp);
          const bs = getComputedStyle(b);
          const cs = getComputedStyle(cur);
          const geoC = getComputedStyle(sp).getPropertyValue('--k-c').trim();
          return [bs.color !== 'rgb(18, 22, 32)', cs.color !== 'rgb(11, 17, 32)', geoC !== ''];
        }""")
        self.assertEqual(res, [True, True, True])

    def test_unlayered_packs_respect_kit_overrides_with_cascade_layers(self):
        res = self.page.evaluate("""async () => {
          const loadCSS = (href) => new Promise((resolve, reject) => {
            const l = document.createElement('link');
            l.rel = 'stylesheet'; l.href = href;
            l.onload = resolve; l.onerror = reject;
            document.head.append(l);
          });
          await Promise.all([loadCSS('/kit/color/color-picker.css'), loadCSS('/kit/md/themes/modern.css')]);
          document.documentElement.dataset.theme = 'dark';
          const cp = document.createElement('div');
          cp.className = 'cp-root';
          const bot = document.createElement('div');
          bot.className = 'k-chat-bot';
          const md = document.createElement('div');
          md.className = 'md-view md-editor';
          bot.append(md);
          document.body.replaceChildren(cp, bot);
          const cpSurf = getComputedStyle(cp).getPropertyValue('--cp-surface').trim();
          const mdStyle = getComputedStyle(md);
          return [cpSurf, mdStyle.paddingTop, mdStyle.backgroundColor];
        }""")
        self.assertEqual(res, ["#121620", "0px", "rgba(0, 0, 0, 0)"])

    def test_js_regressions_table_drawer_scatter_palette_dialog_popover_menu_settings_store(self):
        res = self.page.evaluate("""async () => {
          const kit = await import('/kit/kit.js');
          // 1. store.del
          kit.store.set('k-test-del', 42);
          kit.store.del('k-test-del');
          const delOk = kit.store.get('k-test-del', 'gone') === 'gone';

          // 2. table clickable row does not hijack Enter/Space on child button
          let rowHits = 0;
          const tbl = kit.table(
            [{ key: 'name', label: 'Name', format: () => kit.btn('', null, 'Act') }],
            [{ name: 'A' }],
            { onRow: () => { rowHits++; } },
          );
          document.body.replaceChildren(tbl);
          const childBtn = tbl.querySelector('tbody button');
          childBtn.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
          const tableOk = rowHits === 0;

          // 3. title-less drawer must not emit id="undefined"
          const drw = kit.drawer({ body: 'hi' });
          const drwHeading = drw.el.querySelector('.k-h3');
          const drawerOk = !drwHeading.hasAttribute('id');
          drw.close();

          // 4. scatter ignores null/NaN points without throwing
          const chHost = document.createElement('div');
          chHost.style.width = '300px';
          document.body.replaceChildren(chHost);
          const ch = kit.chart(chHost, { type: 'scatter', series: [{ name: 'S', data: [null, { x: 1, y: 2 }, { x: NaN, y: 3 }] }] });
          const scatterOk = chHost.querySelectorAll('circle.k-chart-dot').length === 1;
          ch.destroy();

          // 5. palette recovers if items() throws
          let threw = false;
          try { await kit.palette({ items: () => { throw new Error('boom'); } }); } catch { threw = true; }
          const p2 = kit.palette({ items: [{ id: '1', label: 'Ok' }] });
          const palOpen = !!document.querySelector('.k-palette');
          document.querySelector('.k-palette').dispatchEvent(new Event('cancel', { cancelable: true }));
          await p2;
          const paletteOk = threw && palOpen;

          // 6. movable dialog aria-labelledby targets title grip, not bar with Maximize button
          const dp = kit.dialog({ title: 'MoveMe', body: 'x', movable: true });
          const dlg = document.querySelector('dialog.k-dialog');
          const lbl = document.getElementById(dlg.getAttribute('aria-labelledby'));
          const dialogOk = lbl && lbl.textContent === 'MoveMe';
          dlg.dispatchEvent(new Event('cancel', { cancelable: true }));
          await dp;

          // 7. menu opened inside popover keeps popover alive on pointerdown
          const anchor = kit.btn('', null, 'Pop');
          const innerBtn = kit.btn('', null, 'Sub');
          document.body.replaceChildren(anchor);
          const closePop = kit.popover(anchor, innerBtn);
          await new Promise(r => setTimeout(r, 10));
          const mp = kit.menu(innerBtn, [{ label: 'Pick', value: 'p' }]);
          await new Promise(r => setTimeout(r, 10));
          const mi = document.querySelector('.k-menu-item');
          mi.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
          const popStillOpen = !!document.querySelector('.k-popover');
          mi.click();
          await mp;
          closePop();

          // 8. settings closes search cleanly and calls section destroy
          let destroyed = 0;
          const sw = kit.settings({
            sections: [{ id: 'a', label: 'Alpha', render: () => kit.settingsRow('FindMe', 'desc', ''), destroy: () => { destroyed++; } }],
          });
          const sIn = sw.el.querySelector('input[type="search"]');
          sIn.value = 'FindMe';
          sIn.dispatchEvent(new Event('input'));
          await new Promise(r => setTimeout(r, 120));
          sw.close();
          const settingsOk = destroyed >= 1;

          // 9. vtable editor click stays open and empty setRows clears aria-activedescendant
          const vt = kit.vtable([{ key: 'n', label: 'N', editable: true }], [{ n: 'hi' }]);
          vt.style.height = '200px';
          document.body.replaceChildren(vt);
          await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
          const cell = vt.querySelector('.k-vtable-cell');
          cell.dispatchEvent(new MouseEvent('dblclick', { bubbles: true }));
          const ed = vt.querySelector('.k-vtable-editor');
          if (ed) ed.click();
          const editorStayed = !!vt.querySelector('.k-vtable-editor');
          vt.setRows([]);
          const clearedAD = !vt.querySelector('.k-vtable-body').hasAttribute('aria-activedescendant');
          vt.destroy();

          return [delOk, tableOk, drawerOk, scatterOk, paletteOk, dialogOk, popStillOpen, settingsOk, editorStayed, clearedAD];
        }""")
        self.assertEqual(res, [True] * 10)


if __name__ == "__main__":
    unittest.main()
