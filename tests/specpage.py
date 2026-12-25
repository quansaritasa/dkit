"""The browser side of the control specs: mounts an example, runs steps, audits the page. Used by spec_conformance_test and spec_proof_test."""
import time

import speclib
from playwright.sync_api import Error
from kitpage import KitPage

SPECS = speclib.load()

# `without` breaks one thing on purpose: an option is dropped from every call of the main function, or a method of its result does nothing.
MOUNT = """async ([ex, spec, without]) => {
  let kit = await import('/kit/kit.js');
  window.fired = [];
  if (without) {
    const name = spec.functions[0].name, real = kit[name], opt = without.option, at = spec.functions[0].args?.findIndex((a) => a.name === 'opts' || a.name === 'spec');
    const drop = (o) => { const { [opt]: _, ...rest } = o || {}; return rest; };
    const call = (...args) => {
      if (opt) args[at] = drop(args[at]);
      const out = real(...args);
      if (without.method) out[without.method] = () => {};
      return out;
    };
    const members = Object.fromEntries(Object.entries(real).map(([k, f]) => [k, without.method === k ? () => {} : (o) => f(opt ? drop(o) : o)]));
    kit = { ...kit, [name]: typeof real === 'function' ? Object.assign(call, members) : members };
  }
  window.kit = kit;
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
      for (const [a, t] of Object.entries({ ...(spec.states || {})[p.part], ...(spec.attrs || {})[p.part] })) {
        const v = a.startsWith(':') ? null : n.getAttribute(a);
        const ok = v === null || ({ boolean: () => v === 'true' || v === 'false', enum: () => t.values.includes(v), number: () => v.trim() !== '' && Number.isFinite(+v), id: () => v.split(' ').some((x) => document.getElementById(x)) }[t.type] || (() => true))();
        if (!ok) bad.push(`${p.part} has ${a}="${v}", which is not ${t.values || 'of type ' + t.type}`);
      }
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


class SpecPage(KitPage):
    def setUp(self):
        super().setUp()
        self.page.set_viewport_size({"width": 1100, "height": 700})  # KitPage's 900px stacks k-split

    def audit(self, spec, got, first=False):
        r = self.page.evaluate(AUDIT, [spec, first])  # an overlay's root may be gone after the first step
        got["bad"] |= set(r["bad"])
        got["seen"] |= set(r["seen"])
        got["states"] |= set(r["states"])
        return set(r["classes"])

    def mount(self, ex, spec, without=None):
        try:
            self.page.evaluate("import('/kit/kit.js').then(() => 0)")
        except Error as e:  # a busy computer can drop one of kit.js's many files: load once more, then fail for real
            if "dynamically imported module" not in str(e):
                raise
            self.page.goto(self.url)
        self.page.evaluate(MOUNT, [ex, spec, without])

    def step(self, spec, st, got, timeout=4000):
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
            node.wait_for(state=arg[0] if arg else "attached", timeout=timeout)
        else:
            getattr(node, do)(timeout=timeout)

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

