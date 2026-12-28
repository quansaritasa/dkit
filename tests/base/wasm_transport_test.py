"""The wasm transport: a host object with call/listen behind kit.call, and detection of /kit/wasm/host.js.

Run: python3 -m unittest discover -s tests/base -p "wasm_transport_test.py"
"""
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "lib"))  # also runs with discover -s tests/base alone

from kitpage import KitPage

STUB = """
const subs = [];
globalThis.__listens = 0;
export default {
  async call(method, args) {
    if (method === "boom") throw new Error("internal error");
    if (method === "bad") throw new Error("text is empty");
    return JSON.stringify({ method, args: JSON.parse(args) });
  },
  listen(cb) { globalThis.__listens++; globalThis.__emit = (n, d) => cb(n, JSON.stringify(d)); return () => { globalThis.__off = true; }; },
};
"""

IMPORT = "const t = await import('/kit/js/base/wasm-transport.js'); const kit = await import('/kit/kit.js');"


class WasmTransport(KitPage):
    def js(self, body):
        return self.page.evaluate("async () => { " + IMPORT + " " + body + " }")

    def fake(self):
        return """const host = { calls: [], offs: 0, cb: null,
          async call(m, a) { if (m === 'bad') throw new Error('text is empty'); return JSON.stringify({ m, a: JSON.parse(a) }); },
          listen(cb) { this.cb = cb; this.n = (this.n || 0) + 1; return () => { this.offs++; }; } };"""

    def test_call_round_trip_and_user_error(self):
        got = self.js(self.fake() + """
          const w = t.wasmTransport(host);
          const ok = await w.call('items/add', { text: 'x' });
          const err = await w.call('bad', null).catch((e) => e.message);
          return [w.name, ok, err];""")
        self.assertEqual(got, ["wasm", {"m": "items/add", "a": {"text": "x"}}, "text is empty"])

    def test_one_listen_per_host_and_close(self):
        got = self.js(self.fake() + """
          const w = t.wasmTransport(host), seen = [];
          w.listen('a', (d) => seen.push(['a', d]));
          w.listen('b', (d) => seen.push(['b', d]));
          host.cb('a', '1'); host.cb('b', '{"k":2}'); host.cb('c', '3');
          w.close();
          return [host.n, seen, host.offs];""")
        self.assertEqual(got, [1, [["a", 1], ["b", {"k": 2}]], 1])

    def stub(self):
        hits = []
        def handle(route):
            hits.append(route.request.url)
            route.fulfill(body=STUB, content_type="text/javascript")
        self.page.route("**/kit/wasm/host.js", handle)
        return hits

    def test_detection_picks_wasm(self):
        self.stub()
        got = self.page.evaluate("""async () => {
          const kit = await import('/kit/kit.js');
          const seen = []; kit.on('items:changed', (n) => seen.push(n));
          const name = await kit.transportName();
          const r = await kit.call('echo', { a: 1 });
          globalThis.__emit('items:changed', 3);
          return [name, r, seen, globalThis.__listens];
        }""")
        self.assertEqual(got, ["wasm", {"method": "echo", "args": {"a": 1}}, [3], 1])

    def test_no_host_keeps_the_old_error(self):
        got = self.page.evaluate("""async () => {
          const kit = await import('/kit/kit.js');
          return kit.transportName().catch((e) => e.message);
        }""")
        self.assertIn("no backend found", got)

    def test_electron_wins_and_the_stub_is_never_requested(self):
        hits = self.stub()
        got = self.page.evaluate("""async () => {
          window.dkit = { call: async () => '1', on: () => () => {} };
          const kit = await import('/kit/kit.js');
          return kit.transportName();
        }""")
        self.assertEqual(got, "electron")
        self.assertEqual(hits, [])


if __name__ == "__main__":
    unittest.main()
