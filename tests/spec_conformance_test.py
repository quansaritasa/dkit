"""Every control spec (web/spec/**/*.kit.json) against the running control, plus the static checks of speclib.py.

Run: cd tests && python -m unittest spec_conformance_test   (one control: ... spec_conformance_test.Conformance.test_tabs)
"""
import re
import time
import unittest

import speclib
from playwright.sync_api import Error
from kitpage import KitPage

SPECS = speclib.load()
OWNER = {c: n for n, (_, s) in SPECS.items() for c in speclib.own(s)}

MOUNT = """async ([ex, spec]) => {
  const kit = await import('/kit/kit.js');
  window.kit = kit; window.fired = [];
  for (const ev of Object.keys(spec.events || {})) document.addEventListener(ev, (e) => fired.push({ event: ev, on: [...e.target.classList || []], detail: e.detail ?? null, bubbles: e.bubbles }), true);
  const box = document.createElement('div');
  box.id = 'box'; box.style.cssText = 'width:40rem';
  document.body.append(box);
  if (ex.html) { box.innerHTML = ex.html; return; }
  const out = new Function('kit', 'box', 'return (' + ex.js + ')')(kit, box);
  if (out instanceof Node && !out.isConnected) box.append(out);
}"""

AUDIT = """([spec, first]) => {
  const sel = (p) => (p.startsWith('k-') ? '.' + p : p), bad = [], seen = [], states = [];
  const TAGS = { BUTTON: 'button', UL: 'list', OL: 'list', LI: 'listitem', NAV: 'navigation', TABLE: 'table', DIALOG: 'dialog', PROGRESS: 'progressbar', FIELDSET: 'group', TEXTAREA: 'textbox', SELECT: 'combobox', HR: 'separator', TH: 'columnheader', TR: 'row', TD: 'cell', A: 'link' };
  const TYPES = { checkbox: 'checkbox', radio: 'radio', range: 'slider', search: 'searchbox', button: 'button', text: 'textbox' };
  const role = (n) => n.getAttribute('role') || (n.multiple ? 'listbox' : n.tagName === 'INPUT' ? TYPES[n.type] : TAGS[n.tagName]) || null;
  const root = sel(spec.anatomy[0].part);
  for (const p of spec.anatomy) {
    const up = p.in == null ? [] : [].concat(p.in), all = [...document.querySelectorAll(sel(p.part))].filter((n) => p.part.startsWith('k-') || n.closest(up.map(sel).join() || root));
    if (all.length) seen.push(p.part);
    if (!p.many && up.length) for (const u of document.querySelectorAll(up.map(sel).join())) {
      const mine = all.filter((n) => n.parentElement.closest(up.map(sel).join()) === u);
      if (mine.length > 1) bad.push(`${p.part} appears ${mine.length} times in one ${up}, but is not marked many`);
    }
    for (const n of all) {
      if (p.role && ![].concat(p.role).includes(role(n))) bad.push(`${p.part} has role ${role(n)}, spec says ${p.role}`);
      if (up.length && !n.parentElement.closest(up.map(sel).join())) bad.push(`${p.part} is outside ${up}`);
      for (const w of p.with || []) if (!n.classList.contains(w)) bad.push(`${p.part} lacks ${w}`);
      for (const a of Object.keys((spec.states || {})[p.part] || {})) if (a.startsWith(':') ? n.matches(a) : n.hasAttribute(a)) states.push(p.part + ' ' + a);
    }
    if (p.required && !all.length && (first || up.length) && (!up.length || document.querySelector(up.map(sel).join()))) bad.push(`${p.part} is required but missing`);
  }
  const ordered = spec.anatomy.filter((p) => p.order);
  for (const a of ordered) for (const b of ordered) {
    if (String(a.in) !== String(b.in) || a.order >= b.order) continue;
    for (const u of a.in ? document.querySelectorAll([].concat(a.in).map(sel).join()) : [document.body]) {
      const x = u.querySelector(sel(a.part)), y = u.querySelector(sel(b.part));
      if (x && y && !(x.compareDocumentPosition(y) & Node.DOCUMENT_POSITION_FOLLOWING)) bad.push(`${a.part} must come before ${b.part}`);
    }
  }
  const classes = [...new Set([...document.body.querySelectorAll('*')].flatMap((n) => [...n.classList]).filter((c) => c.startsWith('k-')))];
  return { bad, seen, states, classes };
}"""

READ = """(key) => {
  const m = key.match(/^(.*)@([.\\w-]+)$/);
  if (!m) return document.querySelectorAll(key).length;
  const n = document.querySelector(m[1]);
  return !n ? '<no element>' : m[2].startsWith('.') ? n[m[2].slice(1)] : n.getAttribute(m[2]);
}"""

FOCUSED = """(parts) => {
  const a = document.activeElement, sel = (p) => (p.startsWith('k-') ? '.' + p : p);
  const hit = parts.filter((p) => p !== 'document' && a && a.closest(sel(p)));
  hit.sort((p, q) => (a.closest(sel(p)).contains(a.closest(sel(q))) ? 1 : -1));
  return hit[0] || 'document';
}"""


def uses(name, seen=()):
    out = set()
    for u in SPECS[name][1].get("uses", []):
        if u in SPECS and u not in seen:
            out |= {u} | uses(u, (*seen, name))
    return out


class Conformance(KitPage):
    def setUp(self):
        super().setUp()
        self.page.set_viewport_size({"width": 1100, "height": 700})  # KitPage's 900px stacks k-split

    def audit(self, spec, got, first=False):
        r = self.page.evaluate(AUDIT, [spec, first])  # an overlay's root may be gone after the first step
        got["bad"] |= set(r["bad"])
        got["seen"] |= set(r["seen"])
        got["states"] |= set(r["states"])
        return set(r["classes"])

    def mount(self, ex, spec):
        try:
            self.page.evaluate("import('/kit/kit.js').then(() => 0)")
        except Error as e:  # a busy computer can drop one of kit.js's many files: load once more, then fail for real
            if "dynamically imported module" not in str(e):
                raise
            self.page.goto(self.url)
        self.page.evaluate(MOUNT, [ex, spec])

    def step(self, spec, st, got):
        do, sel, *arg = st
        node = self.page.locator(sel).first if sel else None
        if do == "press":
            if node:
                node.focus()
            got["keys"].add((self.page.evaluate(FOCUSED, list(spec.get("keys", {}))), arg[0]))
            self.page.keyboard.press(arg[0])
        elif do == "fill":
            node.fill(arg[0])
        elif do == "drag":  # [drag, selector, dx, dy]; the state in mid-drag is audited too
            b = node.bounding_box()
            x, y = b["x"] + b["width"] / 2, b["y"] + b["height"] / 2
            self.page.mouse.move(x, y)
            self.page.mouse.down()
            self.page.mouse.move(x + arg[0], y + arg[1], steps=4)
            self.audit(spec, got)
            self.page.mouse.up()
        elif do == "resize":  # [resize, selector, css width]
            node.evaluate("(n, w) => { n.style.width = w; }", arg[0])
            self.page.wait_for_timeout(200)  # ResizeObserver, then the redraw
        elif do == "eval":  # [eval, selector, statement on n]: a state only JS can set
            node.evaluate("(n, js) => new Function('n', js)(n)", arg[0])
        elif do == "wait":
            node.wait_for(state=arg[0] if arg else "attached", timeout=4000)
        else:
            getattr(node, do)(timeout=4000)

    def expect(self, title, want, got):
        for key, value in want.items():
            end = time.monotonic() + 3
            while True:
                now = self.page.evaluate(READ, key)
                ok = bool(now) == value if isinstance(value, bool) and "@" not in key else now == value
                if ok or time.monotonic() > end:
                    break
                time.sleep(.03)
            if not ok:
                got["bad"].add(f"check {title!r}: {key} is {now!r}, expected {value!r}")

    def conform(self, name):
        spec = SPECS[name][1]
        got = {"bad": set(), "seen": set(), "states": set(), "keys": set()}
        used, rendered = {c.get("example", 0) for c in spec.get("checks", [])}, set()
        runs = [(c.get("example", 0), c) for c in spec.get("checks", [])] + [(i, None) for i in range(len(spec["examples"])) if i not in used]
        for n, (i, c) in enumerate(runs):
            if n:
                self.page.goto(self.url)
            ex = spec["examples"][i]
            self.mount(ex, spec)
            classes = self.audit(spec, got, True)
            title = c["title"] if c else ex["title"]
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
        self.assertEqual(speclib.check_all(), [])


if __name__ == "__main__":
    unittest.main()
