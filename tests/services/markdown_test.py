"""kit.markdown frontmatter option: a leading --- block as a yaml code block, not a rule and a heading.

Run: cd tests && python3 -m unittest markdown_test   (needs playwright; no Go needed)
"""
import unittest

from kitpage import KitPage

MOUNT = """async () => {
  const load = (s) => new Promise((ok) => { const e = document.createElement('script'); e.charset = 'utf-8'; e.src = '/kit/md/' + s; e.onload = ok; document.head.append(e); });
  for (const s of ['marked.min.js', 'highlight.min.js', 'purify.min.js', 'md-editor.js']) await load(s);
  window.kit = await import('/kit/kit.js');
  window.note = '---\\nname: a-skill\\nmetadata:\\n  type: feedback\\n---\\n\\nBody text here.';
}"""


class MarkdownFrontmatter(KitPage):
    def setUp(self):
        super().setUp()
        self.page.evaluate(MOUNT)

    def show(self, key, props):
        self.page.evaluate("([k, p]) => { document.body.replaceChildren(kit.markdown(k, note, p)); }", [key, props])
        self.page.wait_for_selector(".md-view.md-editor section")

    def test_block_option_shows_yaml_code_and_no_header(self):
        self.show("block", {"frontmatter": "block"})
        self.page.wait_for_selector(".md-view pre code")
        self.assertIn("name: a-skill", self.page.inner_text(".md-view pre"))
        self.assertIn("type: feedback", self.page.inner_text(".md-view pre"))
        self.assertEqual(self.page.locator(".md-view .md-header").count(), 0)
        self.assertIn("Body text here.", self.page.inner_text(".md-view"))

    def test_default_is_unchanged(self):
        self.show("default", None)  # md-editor reads the block as a rule and a heading: the reason the option exists
        self.page.wait_for_selector(".md-view h2")
        self.assertIn("name: a-skill", self.page.inner_text(".md-view h2"))
        self.assertEqual(self.page.locator(".md-view pre").count(), 0)

    def test_option_is_not_an_element_attribute(self):
        self.show("attr", {"frontmatter": "block", "id": "x"})
        self.assertIsNone(self.page.get_attribute("#x", "frontmatter"))


if __name__ == "__main__":
    unittest.main()
