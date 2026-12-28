"""Soft-only looks, rendered: panels that lose their frame in soft (border tokens are transparent) take the panel shadow.

Run: cd tests && python3 -m unittest skin_soft_test   (needs playwright and Go)
"""
from server import Server

SHADOW = "el => getComputedStyle(el).boxShadow"


class SkinSoft(Server):
    def tearDown(self):
        pass  # each test opens and closes its own pages

    def shadows(self, skin):
        """Box shadows of the first card, task list and flat button, the skin set at load (?skin=) so no transition runs."""
        page = self.browser.new_page(viewport={"width": 1280, "height": 900})
        try:
            page.goto(self.url.replace("/#", f"/gallery.html?skin={skin}#"))
            page.wait_for_selector("#demo-dtree")
            return [page.eval_on_selector(s, SHADOW) for s in (".k-card", ".k-tasks", "main button.k-btn.k-btn-flat:not(.k-navbar *)")]
        finally:
            page.close()

    def test_tasks_take_panel_shadow_and_flat_button_none(self):
        card, tasks, flat = self.shadows("soft")
        self.assertNotIn(card, ("", "none"))
        self.assertEqual(tasks, card, ".k-tasks shadow differs from .k-card")
        # flat buttons: no frame and no shadow, as in classic (every layer is transparent)
        self.assertNotRegex(flat, r"rgba?\((?!0, 0, 0, 0\))|color\(", f"flat button shadow {flat!r} is visible")

    def test_classic_keeps_its_look(self):
        card, tasks, flat = self.shadows("classic")
        self.assertEqual(tasks, card, "classic .k-tasks is a panel: it takes the card shadow too")
        self.assertFalse(flat.startswith(card), "classic flat buttons must not take soft's panel shadow")
