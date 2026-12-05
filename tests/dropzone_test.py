"""dropzone: drop, paste, type/size/count rejection, remove, clear, destroy, object URL revoke.

Run: cd tests && python3 -m unittest dropzone_test   (needs playwright; no Go needed)
"""
import unittest

from kitpage import KitPage

MOUNT = """async () => {
  const kit = await import('/kit/kit.js');
  document.body.innerHTML = '<div id="box" style="height:100px"></div>';
  window.revoked = []; const rv = URL.revokeObjectURL; URL.revokeObjectURL = (u) => { revoked.push(u); rv(u); };
  window.dz = kit.dropzone(box, { accept: 'image/*,.txt', max: 3, maxBytes: 100 });
  window.mk = (name, type, n = 5) => new File(['x'.repeat(n)], name, { type });
  window.send = (kind, files) => {
    const dt = new DataTransfer(); files.forEach((f) => dt.items.add(f));
    const e = kind === 'paste' ? new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true })
      : new DragEvent(kind, { dataTransfer: dt, bubbles: true, cancelable: true });
    box.dispatchEvent(e);
  };
  window.names = () => dz.files().map((f) => f.name);
}"""


class Dropzone(KitPage):
    def setUp(self):
        super().setUp()
        self.page.evaluate(MOUNT)

    def names(self):
        return self.page.evaluate("names()")

    def test_drop_and_paste(self):
        self.page.evaluate("send('drop', [mk('a.png', 'image/png')])")
        self.page.evaluate("send('paste', [mk('b.txt', 'text/plain')])")
        self.assertEqual(self.names(), ["a.png", "b.txt"])
        self.assertEqual(self.page.locator(".k-dropzone-thumb").count(), 2)

    def test_rejections(self):
        self.page.evaluate("send('drop', [mk('a.pdf', 'application/pdf'), mk('big.png', 'image/png', 500)])")
        self.assertEqual(self.names(), [])
        self.page.evaluate("send('drop', ['1', '2', '3', '4'].map((n) => mk(n + '.txt', 'text/plain')))")
        self.assertEqual(self.names(), ["1.txt", "2.txt", "3.txt"])

    def test_remove_clear_destroy(self):
        self.page.evaluate("send('drop', [mk('a.png', 'image/png'), mk('b.png', 'image/png')])")
        self.page.locator(".k-dropzone-remove").first.click()
        self.assertEqual(self.names(), ["b.png"])
        self.assertEqual(self.page.evaluate("revoked.length"), 1)
        self.page.evaluate("dz.clear()")
        self.assertEqual(self.names(), [])
        self.assertEqual(self.page.evaluate("revoked.length"), 2)
        self.page.evaluate("dz.destroy(); send('drop', [mk('c.png', 'image/png')])")
        self.assertEqual(self.names(), [])
        self.assertEqual(self.page.locator(".k-dropzone").count(), 0)


if __name__ == "__main__":
    unittest.main()
