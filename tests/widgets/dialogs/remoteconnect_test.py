"""remoteconnect: QR code, address, copy field, rotate with confirm, remote-off note, backend error.

Run: cd tests && python3 -m unittest remoteconnect_test   (needs playwright; no Go needed)
"""
import unittest

from kitpage import KitPage

MOUNT = """async (opts) => {
  const kit = await import('/kit/kit.js');
  window.kit = kit; window.calls = [];
  kit.setTransport({ name: 'test', listen() {}, call: async (m) => {
    calls.push(m);
    if (opts.fail) throw new Error('boom');
    if (m === 'remote/rotate') return { url: 'http://100.64.0.1:8765/#token=new', canRotate: true };
    return opts.info;
  } });
  window.done = kit.remoteconnect();
}"""
ON = {"url": "http://100.64.0.1:8765/#token=old", "canRotate": True}


class RemoteConnect(KitPage):
    def open(self, info=ON, fail=False):
        self.page.evaluate(MOUNT, {"info": info, "fail": fail})
        self.page.wait_for_selector("dialog.k-remote[open]")

    def test_shows_qr_and_address(self):
        self.open()
        self.page.wait_for_selector(".k-remote-qr svg")
        self.assertEqual(self.page.input_value(".k-remote-url"), ON["url"])
        self.assertGreater(self.page.locator(".k-remote-qr svg rect, .k-remote-qr svg path").count(), 0)
        self.assertEqual(self.page.eval_on_selector(".k-remote-qr", "e => getComputedStyle(e).backgroundColor"), "rgb(255, 255, 255)")

    def test_qr_decodes_to_the_address(self):
        r = self.page.evaluate("""async () => {
          if (!('BarcodeDetector' in window)) return null;
          const kit = await import('/kit/kit.js');
          const url = 'http://100.64.0.1:8765/#token=AbCdEf123_-xyz';
          const img = new Image();
          img.src = 'data:image/svg+xml;utf8,' + encodeURIComponent(kit.qrSvg(url).replace('<svg', '<svg width="400" height="400"'));
          await img.decode();
          const c = document.createElement('canvas'); c.width = c.height = 440;
          const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, 440, 440); x.drawImage(img, 20, 20, 400, 400);
          return (await new BarcodeDetector({ formats: ['qr_code'] }).detect(c)).map((o) => o.rawValue);
        }""")
        if r is None:
            self.skipTest("BarcodeDetector not available in this Chromium")
        self.assertEqual(r, ["http://100.64.0.1:8765/#token=AbCdEf123_-xyz"])

    def test_rotate_asks_then_replaces_the_address(self):
        self.open()
        self.page.wait_for_selector(".k-remote-qr svg")
        before = self.page.inner_html(".k-remote-qr")
        self.page.click("text=New token")
        self.page.click("button.k-btn-danger")
        self.page.wait_for_function("document.querySelector('.k-remote-url').value.endsWith('#token=new')")
        self.assertNotEqual(self.page.inner_html(".k-remote-qr"), before)
        self.assertEqual(self.page.evaluate("calls"), ["remote/info", "remote/rotate"])

    def test_rotate_cancel_keeps_the_address(self):
        self.open()
        self.page.wait_for_selector(".k-remote-qr svg")
        self.page.click("text=New token")
        self.page.click("button:text-is(\"Cancel\")")
        self.assertEqual(self.page.input_value(".k-remote-url"), ON["url"])
        self.assertEqual(self.page.evaluate("calls"), ["remote/info"])

    def test_off_shows_the_note_only(self):
        self.open({"url": "", "note": "Install Tailscale first", "canRotate": False})
        self.page.wait_for_selector("text=Install Tailscale first")
        self.assertEqual(self.page.locator(".k-remote-qr svg").count(), 0)
        self.assertTrue(self.page.is_hidden(".k-remote-body"))
        self.assertTrue(self.page.is_hidden("text=New token"))

    def test_backend_error_is_shown(self):
        self.open(fail=True)
        self.page.wait_for_selector(".k-alert-danger:visible")
        self.assertIn("boom", self.page.inner_text(".k-alert-danger"))

    def test_done_closes_and_resolves(self):
        self.open()
        self.page.click("text=Done")
        self.page.evaluate("done")
        self.assertEqual(self.page.locator("dialog.k-remote").count(), 0)


if __name__ == "__main__":
    unittest.main()
