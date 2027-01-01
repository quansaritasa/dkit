"""Every control spec (web/spec/**/*.kit.json) against the running control, plus the static checks of speccheck.py.

Run: cd tests && python -m unittest spec_conformance_test   (one control: ... spec_conformance_test.Conformance.test_tabs)
"""
import re
import time
import unittest

import speccheck
import speclib
import spectypes
from kitpage import KitPage
from specpage import SPECS, SpecPage

TYPES = speclib.all_types(speclib.exports())
OWNER = {c: n for n, (_, s) in SPECS.items() for c in speclib.own(s)}

def uses(name, seen=()):
    out = set()
    for u in SPECS[name][1].get("uses", []):
        if u in SPECS and u not in seen:
            out |= {u} | uses(u, (*seen, name))
    return out


class Conformance(SpecPage):
    def conform(self, name):
        spec = SPECS[name][1]
        got = {"bad": set(), "seen": set(), "states": set(), "keys": set()}
        rendered = set()
        used = {c.get("example", 0) for c in spec.get("checks", []) if not {"js", "html"} & set(c)}
        runs = [(speclib.shown(spec, c), c) for c in spec.get("checks", [])] + [(ex, None) for i, ex in enumerate(spec["examples"]) if i not in used]
        for n, (ex, c) in enumerate(runs):
            if n:
                self.page.goto(self.url)
            self.mount(ex, spec)
            classes = self.audit(spec, got, ex is not c)  # a check with its own page may end with the control gone
            title = (c or ex)["title"]
            for st in (c or {}).get("steps", []):
                try:
                    self.step(spec, st, got)
                except Exception as e:  # a step that cannot run is a finding, not a crash
                    got["bad"].add(f"check {title!r}: step {st} failed: {str(e).splitlines()[0]}")
                    break
                classes |= self.audit(spec, got)
            if "js" in ex:
                rendered |= classes
            if not c:
                continue
            self.expect(title, c.get("expect", {}), got)
            classes = self.audit(spec, got)
            if "js" in ex:
                rendered |= classes
            if f := c.get("fires"):
                want, hits, end = spec["events"][f["event"]], [], time.monotonic() + 1
                while not hits and time.monotonic() < end:  # native events such as toggle come a task later
                    all_ = [x for x in self.page.evaluate("fired") if x["event"] == f["event"]]
                    hits = [x for x in all_ if want["on"] in x["on"]]
                if not hits:
                    got["bad"].add(f"check {title!r}: {f['event']} did not fire on {want['on']} (saw {all_})")
                elif want["detail"] is not None and not spectypes.fits(hits[-1]["detail"], want["detail"], TYPES):
                    got["bad"].add(f"check {title!r}: {f['event']} carried {hits[-1]['detail']!r}, which is not {want['detail']}")
                elif hits[-1]["bubbles"] != want["bubbles"] or ("detail" in f and hits[-1]["detail"] != f["detail"]) or (want["detail"] is None and hits[-1]["detail"] is not None and hits[-1]["detail"] != 0):
                    got["bad"].add(f"check {title!r}: {f['event']} was {hits[-1]}")
        bad, gaps = got["bad"], " ".join(spec.get("gaps", []))
        excused = lambda word: re.search(rf"(?<![\w-]){re.escape(word)}(?![\w-])", gaps)  # named in gaps: known to be unreachable
        bad |= {f"part {p['part']} never appears in an example or check" for p in spec["anatomy"] if p["part"] not in got["seen"] and not excused(p["part"])}
        bad |= {f"state {p} [{a}] never appears in an example or check" for p, m in spec.get("states", {}).items() for a in m if f"{p} {a}" not in got["states"]}
        bad |= {f"key {k} on {p} is never pressed" for p, m in spec.get("keys", {}).items() for k in m if (p, k) not in got["keys"]}
        allowed = uses(name) | {name}
        for c in rendered:
            who = OWNER.get(c) or next((n for o, n in OWNER.items() if o.endswith("-") and c.startswith(o)), None)
            if not who and not speclib.HELPERS.match(c):
                bad.add(f"renders class {c}, which no spec accounts for")
            elif who and who not in allowed:
                bad.add(f"renders {c} of {who}, which is not in uses")
        self.assertEqual(sorted(bad), [], name)


for _name in SPECS:
    setattr(Conformance, "test_" + _name, lambda self, n=_name: self.conform(n))


class Exports(KitPage):
    def test_kit_d_ts_names_every_export(self):
        real = set(self.page.evaluate("async () => Object.keys(await import('/kit/kit.js'))"))
        typed = {n for n, v in speclib.exports().items() if re.match(r"export (function|const)", v[0])}
        self.assertEqual((sorted(real - typed), sorted(typed - real)), ([], []), "(exported without a type, typed but not exported)")


class Static(unittest.TestCase):
    def test_specs_match_the_code(self):
        self.assertEqual(speccheck.check_all(), [])


if __name__ == "__main__":
    unittest.main()
