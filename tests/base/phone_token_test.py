"""httpTransport phone token: taken from #token=, stripped from the hash, kept in localStorage, reused after reload, dropped on 401.

Run: python3 -m unittest discover -s tests/base -p "phone_token_test.py"
"""
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "lib"))  # also runs with discover -s tests/base alone

from kitpage import KitPage

# Stubs fetch with the given status, makes one call, and reports what the page saw.
CALL = """async (status) => {
  const { httpTransport } = await import('/kit/js/base/transport.js');
  const sent = [];
  window.fetch = async (url, init) => { sent.push(init.headers.Authorization); return new Response(JSON.stringify(status === 200 ? 1 : { error: 'no' }), { status }); };
  let err = '';
  try { await httpTransport().call('ping', null); } catch (e) { err = e.message; }
  return { auth: sent[0], hash: location.hash, kept: localStorage.getItem('kit-token'), err };
}"""


class PhoneToken(KitPage):
    def test_hash_token_is_stripped_kept_reused_and_dropped_on_401(self):
        self.page.goto(self.url + "?phone#token=abc&x=1")
        got = self.page.evaluate(CALL, 200)
        self.assertEqual((got["auth"], got["hash"], got["kept"], got["err"]), ("Bearer abc", "#x=1", "abc", ""))

        self.page.reload()  # no token in the hash now: the kept one is sent
        got = self.page.evaluate(CALL, 200)
        self.assertEqual((got["auth"], got["hash"], got["kept"]), ("Bearer abc", "#x=1", "abc"))

        got = self.page.evaluate(CALL, 401)
        self.assertEqual((got["auth"], got["kept"], got["err"]), ("Bearer abc", None, "no"))


if __name__ == "__main__":
    unittest.main()
