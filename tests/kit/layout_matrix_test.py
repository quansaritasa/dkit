"""Layout invariants on every OS root x width: mac (87.5% root) and linux, at compact 480, medium 800 and expanded 1280.

Each check is behaviour, not CSS text, and runs in every cell, so a rule that only holds on one OS or one width fails here.
v0.9.38 shipped an unclosed @media (form gap only at <= 600px) and mac heights that ignored --k-density; tests pinned
to linux at one width passed both.

Run: cd tests && python3 -m unittest kit.layout_matrix_test   (needs playwright)
"""
from kitpage import KitPage

OSES = ("linux", "mac")
WIDTHS = {"compact": 480, "medium": 800, "expanded": 1280}

MARKUP = """
<form class="k-form" id="f"><label class="k-field"><span class="k-field-label">Name</span><input class="k-input"><span class="k-field-hint">hint</span></label><div>next</div></form>
<form class="k-form-h" id="fh"><label class="k-field"><span class="k-field-label">Label</span><input class="k-input"></label></form>
<div class="k-shell" data-nav="auto" id="sh"><aside class="k-sidebar"><nav class="k-sidenav"></nav></aside><main>page</main></div>
<div class="k-grid k-cols-4" id="g"><div>a</div><div>b</div><div>c</div><div>d</div></div>
"""

PROBE = """async ([os, skin]) => {
  const h = document.documentElement; h.dataset.os = os; h.dataset.skin = skin;
  await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
  const q = (s) => document.querySelector(s), cs = (s) => getComputedStyle(q(s));
  const lab = q('#fh .k-field-label').getBoundingClientRect(), inp = q('#fh .k-input').getBoundingClientRect();
  const p = document.createElement('div'); document.body.append(p); p.style.height = 'var(--k-h)';
  const kh = parseFloat(getComputedStyle(p).height); p.remove();
  const cols = cs('#g').gridTemplateColumns.split(' ').length;
  return { gap: parseFloat(cs('#f').rowGap) || 0, hint: cs('#f .k-field-hint').position, side: inp.left >= lab.right - 1,
           mode: q('#sh').dataset.mode, kh, cols, overflow: h.scrollWidth - innerWidth };
}"""


class LayoutMatrix(KitPage):
    def cell(self, os, width, skin="classic"):
        self.page.set_viewport_size({"width": width, "height": 800})
        self.page.evaluate("async (m) => { await import('/kit/kit.js'); document.body.innerHTML = m; }", MARKUP)
        return self.page.evaluate(PROBE, [os, skin])

    def each(self, check):
        """Runs check(os, width_name, width_px, probe) in every cell, each as its own subTest."""
        for os in OSES:
            for name, w in WIDTHS.items():
                with self.subTest(os=os, width=name):
                    check(os, name, w, self.cell(os, w))

    def test_form_gap_and_hint_everywhere(self):
        def check(os, name, w, got):
            self.assertGreater(got["gap"], 0)
            self.assertEqual(got["hint"], "absolute")
        self.each(check)

    def test_aligned_form_stacks_only_when_compact(self):
        self.each(lambda os, name, w, got: self.assertEqual(got["side"], name != "compact", got))

    def test_shell_auto_nav_follows_width_in_rem(self):
        # Size classes are rem: mac's 14px root fits more rem in the same pixels (800px = 57rem = expanded).
        def check(os, name, w, got):
            rem = w / (14 if os == "mac" else 16)
            self.assertEqual(got["mode"], "drawer" if rem < 37.5 else "rail" if rem < 52.5 else "full")
        self.each(check)

    def test_cols_step_down(self):
        want = {"compact": 1, "medium": 2, "expanded": 4}
        self.each(lambda os, name, w, got: self.assertEqual(got["cols"], want[name]))

    def test_no_horizontal_page_scroll(self):
        self.each(lambda os, name, w, got: self.assertLessEqual(got["overflow"], 0))

    def test_dense_shrinks_heights_on_every_os(self):
        for os in OSES:
            with self.subTest(os=os):
                classic, dense = self.cell(os, 1280)["kh"], self.cell(os, 1280, "dense")["kh"]
                self.assertAlmostEqual(dense, classic * .8, delta=.2)
