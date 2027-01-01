"""tree icons: "emoji" draws Qview-style glyphs (🗂/📂 folders, a per-kind file glyph); node.icon takes an emoji or a kit icon name.

Run: cd tests && python3 -m unittest tree_glyph_test   (needs playwright; no Go needed)
"""
import unittest

from kitpage import KitPage

MOUNT = """async (icons) => {
  const kit = await import('/kit/kit.js');
  const nodes = [
    { id: 'full', label: 'docs', children: [{ id: 'sub', label: 'sub', children: [{ id: 'n', label: 'notes.md' }] }] },
    { id: 'empty', label: 'empty', children: [{ id: 'e2', label: 'e2', children: [] }] },
    { id: 'lazy', label: 'lazy', lazy: true },
    { id: 'pdf', label: 'Book.PDF' }, { id: 'go', label: 'main.go' }, { id: 'odd', label: 'blob.xyz' },
    { id: 'star', label: 'star', icon: '★' }, { id: 'svg', label: 'svg', icon: 'plus' },
  ];
  window.t = kit.tree(nodes, { icons, expanded: ['empty'] });
  document.body.replaceChildren(t);
}"""
GLYPH = "(id) => t.querySelector(`[data-id='${id}'] .k-icon:not(.k-caret)`).textContent"


class TreeGlyph(KitPage):
    def mount(self, icons):
        self.page.evaluate(MOUNT, icons)
        self.page.wait_for_selector("[data-id=svg]")

    def glyph(self, id):
        return self.page.evaluate(GLYPH, id)

    def test_emoji_icons(self):
        self.mount("emoji")
        self.assertEqual(self.glyph("full"), "🗂")  # html pins data-os=linux, so not the Windows 📁
        self.assertEqual(self.glyph("empty"), "📂")  # only an empty folder under it
        self.assertEqual(self.glyph("e2"), "📂")
        self.assertEqual(self.glyph("lazy"), "🗂")  # not loaded yet: may hold files
        self.assertEqual([self.glyph(i) for i in ("pdf", "go", "odd")], ["📕", "⌨", "📄"])
        self.assertEqual(self.glyph("star"), "★")  # node.icon wins
        self.assertEqual(self.page.evaluate("t.querySelectorAll('[data-id=svg] .k-icon:not(.k-caret) svg path').length"), 1)

    def test_default_icons_stay_svg_and_take_text(self):
        self.mount(True)
        self.assertEqual(self.page.evaluate("t.querySelectorAll('[data-id=full] .k-icon:not(.k-caret) svg path').length > 0"), True)
        self.assertEqual(self.glyph("star"), "★")
        self.assertEqual(self.page.evaluate("t.querySelectorAll('.k-icon-glyph').length"), 1)

    def test_helpers(self):
        got = self.page.evaluate("""async () => {
          const kit = await import('/kit/kit.js');
          return [kit.fileGlyph('a.md'), kit.fileGlyph('Dockerfile'), kit.fileGlyphKind('x.svg'), kit.kindGlyph('other'), kit.folderGlyph(true)];
        }""")
        self.assertEqual(got, ["📝", "⌨", "image", "📄", "📂"])


if __name__ == "__main__":
    unittest.main()
