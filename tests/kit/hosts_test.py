"""kit.js under the Electron preload, the Tauri global and a custom transport, against the template dev server.

Run: python3 -m unittest tests.kit.hosts_test   (needs playwright and Go)
"""
import unittest

from server import Server


FAKE_ELECTRON = """
window.__events = {};
const items = [{ text: 'one', status: 'done' }];
window.dkit = {
  call: async (method, argsJSON) => {
    const a = JSON.parse(argsJSON);
    if (method === 'items') return JSON.stringify(items);
    if (method === 'items/add') {
      if (!String(a.text || '').trim()) throw new Error("Error invoking remote method 'dkit:call': Error: text is empty");
      items.push({ text: a.text, status: 'new' });
      setTimeout(() => (window.__events['items:changed'] || []).forEach((cb) => cb(items.length)), 10);
      return JSON.stringify(items);
    }
    throw new Error("Error invoking remote method 'dkit:call': Error: unknown method \\"" + method + "\\"");
  },
  on: (name, cb) => { (window.__events[name] = window.__events[name] || []).push(cb); },
};
"""

FAKE_TAURI = """
window.__listeners = {};
const items = [{ text: 'one', status: 'done' }, { text: 'two', status: 'new' }];
window.__TAURI__ = {
  core: { invoke: async (cmd, { method, args }) => {
    if (cmd !== 'dkit_call') throw 'wrong command ' + cmd;
    const a = JSON.parse(args);
    if (method === 'items') return JSON.stringify(items);
    if (method === 'items/add') { if (!String(a.text || '').trim()) throw 'text is empty'; items.push({ text: a.text, status: 'new' });
      setTimeout(() => (window.__listeners['items:changed'] || []).forEach((cb) => cb({ payload: items.length })), 10); return JSON.stringify(items); }
    throw 'unknown method "' + method + '"';
  } },
  event: { listen: async (name, cb) => { (window.__listeners[name] = window.__listeners[name] || []).push(cb); return () => {}; } },
};
"""


class Hosts(Server):
    """kit.js picks the Electron preload or Tauri global before the Go transport and speaks the same contract."""

    def open_with(self, script):
        self.page = self.browser.new_page()
        self.errors = []
        self.requests = []
        self.page.on("pageerror", lambda e: self.errors.append(str(e)))
        self.page.on("request", lambda r: self.requests.append(r.url))
        self.page.add_init_script(script)
        self.page.goto(self.url)
        self.page.wait_for_selector(".k-item")

    def check_host(self, name, start_count):
        self.assertEqual(self.kit("await kit.transportName()"), name)
        self.assertEqual(self.page.locator(".k-item").count(), start_count)
        self.assertEqual(self.kit("await kit.call('items/add', {text: ' '}).then(() => 'ok', e => e.message)"), "text is empty")
        self.assertIn("unknown method", self.kit("await kit.call('nope').then(() => 'ok', e => e.message)"))
        got = self.kit("""await new Promise((resolve) => { kit.on('items:changed', (n) => resolve(n)); kit.call('items/add', {text: 'evt'}); })""")
        self.assertEqual(got, start_count + 1)
        self.assertFalse(any(u.endswith("/kit/transport.js") for u in self.requests), "Go transport must not be fetched")

    def test_electron_preload(self):
        self.open_with(FAKE_ELECTRON)
        self.check_host("electron", 1)

    def test_tauri_global(self):
        self.open_with(FAKE_TAURI)
        self.check_host("tauri", 2)

    def test_set_transport_wins(self):
        self.open_with("")
        name = self.kit("""(kit.setTransport({ name: 'custom', call: async (m) => [{ text: m, status: 'info' }], listen() {} }), await kit.transportName())""")
        self.assertEqual(name, "custom")
        self.assertEqual(self.kit("await kit.call('hello')"), [{"text": "hello", "status": "info"}])


if __name__ == "__main__":
    unittest.main()
