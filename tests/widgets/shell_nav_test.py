"""kit.shell: writing data-nav straight on a live .k-shell switches its nav form, the same as handle.nav(mode) does.

    python3 -m unittest discover -s tests -p "shell_nav_test.py"
"""
from kitpage import KitPage

SETUP = """async () => {
  const kit = await import('/kit/kit.js');
  document.body.innerHTML = '<div class="k-shell" data-nav="full" style="width:80rem"><aside class="k-sidebar" id="nav"></aside><main></main></div>';
  window.sh = document.querySelector('.k-shell');
  kit.shell(window.sh);
  return window.sh.dataset.mode;
}"""

SET = """async (mode) => {
  window.sh.dataset.nav = mode;
  await new Promise((r) => setTimeout(r));
  return window.sh.dataset.mode;
}"""


class ShellNav(KitPage):
    def test_data_nav_attribute_change_reapplies(self):
        self.assertEqual(self.page.evaluate(SETUP), "full")
        self.assertEqual(self.page.evaluate(SET, "rail"), "rail")
        self.assertEqual(self.page.evaluate("() => document.getElementById('nav').hasAttribute('data-collapsed')"), True)
        self.assertEqual(self.page.evaluate(SET, "drawer"), "drawer")
        self.assertEqual(self.page.evaluate(SET, "auto"), "full")  # 80rem wide: auto resolves to full

    def test_shell_added_later_is_picked_up(self):
        mode = self.page.evaluate("""async () => {
          await import('/kit/kit.js');
          document.body.innerHTML = '<div class="k-shell" data-nav="rail"><aside class="k-sidebar"></aside></div>';
          await new Promise((r) => setTimeout(r));
          return document.querySelector('.k-shell').dataset.mode;
        }""")
        self.assertEqual(mode, "rail")
