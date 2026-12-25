"""Do the spec checks prove anything? Break one key, option or method at a time; some check of that control must then fail.

Run: cd tests && python -m unittest spec_proof_test   (one control: ... spec_proof_test.Proof.test_tabs)
In parallel parts: SPEC_PART=1/4 python -m unittest spec_proof_test, and so on to 4/4. 0/1 runs none.
"""
import os
import re
import time
import unittest

import speclib
from playwright.sync_api import Error
from specpage import READ, SPECS, SpecPage


class Proof(SpecPage):
    def passes(self, spec, c, without=None, skip=None, limit=4.0):
        """Whether check c passes, and how long its result took. `skip` is a key that is not pressed."""
        self.page.goto(self.url)
        got = {"bad": set(), "seen": set(), "states": set(), "keys": set()}
        try:
            self.mount(speclib.shown(spec, c), spec, without)
            for st in c.get("steps", []):
                if skip and st[0] == "press" and st[2] == skip:
                    if st[1]:
                        self.page.locator(st[1]).first.focus()
                    continue
                self.step(spec, st, got, 4000 if limit >= 4 else 700)
        except Error:
            return False, 0
        start = time.monotonic()
        while True:
            if self.holds(spec, c):
                return True, time.monotonic() - start
            if time.monotonic() - start > limit:
                return False, 0
            time.sleep(.03)

    def holds(self, spec, c):
        for key, want in c.get("expect", {}).items():
            if self.page.evaluate(READ, key) != want:
                return False
        if f := c.get("fires"):
            on = spec["events"][f["event"]]["on"]
            hits = [x for x in self.page.evaluate("fired") if x["event"] == f["event"] and on in x["on"]]
            return bool(hits) and ("detail" not in f or hits[-1]["detail"] == f["detail"])
        return True

    def prove(self, name):
        spec, waits = SPECS[name][1], {}
        checks = spec.get("checks", [])

        def caught(candidates, **broken):
            for i in candidates:
                if i not in waits:
                    ok, took = self.passes(spec, checks[i])
                    self.assertTrue(ok, f"{name}: check {checks[i]['title']!r} fails before anything is broken")
                    waits[i] = took + .25
                if not self.passes(spec, checks[i], **broken, limit=waits[i])[0]:
                    return True
            return False

        text = [str(speclib.shown(spec, c).get("js", "")) + str(c.get("steps", "")) for c in checks]
        bad = []
        for key in sorted({k for m in spec.get("keys", {}).values() for k in m}):
            if not caught([i for i, c in enumerate(checks) if any(st[0] == "press" and st[2] == key for st in c.get("steps", []))], skip=key):
                bad.append(f"key {key}")
        for opt in spec.get("props", {}):
            if not caught([i for i, t in enumerate(text) if re.search(rf"\b{opt}\b", t)], without={"option": opt}):
                bad.append(f"option {opt}")
        for m in spec.get("methods", {}):
            if not caught([i for i, t in enumerate(text) if re.search(rf"\.{m}\(", t)], without={"method": m}):
                bad.append(f"method {m}")
        gaps = " ".join(spec.get("gaps", []))
        bad = [b for b in bad if not re.search(rf"(?<![\w-]){re.escape(b.split()[1])}(?![\w-])", gaps)]
        self.errors.clear()  # what a broken control throws is not a finding
        self.assertEqual(bad, [], f"{name}: these can break and every check still passes: {bad}")


_part, _of = map(int, os.environ.get("SPEC_PART", "1/1").split("/"))
for _i, _name in enumerate(n for n, (_, s) in SPECS.items() if {"keys", "props", "methods"} & set(s)):
    if _i % _of == _part - 1:
        setattr(Proof, "test_" + _name, lambda self, n=_name: self.prove(n))


if __name__ == "__main__":
    unittest.main()
