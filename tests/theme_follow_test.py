"""<html data-k-theme="app">: the kit follows the app's html.dark and never applies its own saved or system theme.

Run: cd tests && python -m unittest theme_follow_test
"""
import unittest

from kitpage import KitPage

STATE = "[document.documentElement.classList.contains('dark'), document.documentElement.dataset.theme, getComputedStyle(document.documentElement).colorScheme]"
DARK, LIGHT = [True, "dark", "dark"], [False, "light", "light"]


class ThemeFollow(KitPage):
    def open(self, attrs, system):
        self.page.emulate_media(color_scheme=system)
        self.page.route("**/follow.html", lambda r: r.fulfill(content_type="text/html", body=f"""<!doctype html><html {attrs}>
            <link rel="stylesheet" href="/kit/kit.css"><body><script type="module" src="/kit/kit.js"></script></body></html>"""))
        self.page.goto(self.url + "follow.html")
        self.page.wait_for_function("document.documentElement.dataset.theme")
        return self.page.evaluate(STATE)

    def test_the_apps_mode_wins_over_the_system(self):
        self.assertEqual(self.open('data-k-theme="app" class="dark"', "light"), DARK)
        self.assertEqual(self.open('data-k-theme="app"', "dark"), LIGHT)

    def test_the_kits_saved_theme_is_not_applied(self):
        self.page.evaluate("localStorage.setItem('kit-theme', 'dark')")
        self.assertEqual(self.open('data-k-theme="app"', "light"), LIGHT)

    def test_it_follows_a_later_switch(self):
        self.open('data-k-theme="app"', "light")
        for want in (DARK, LIGHT):
            self.page.evaluate("document.documentElement.classList.toggle('dark')")
            self.page.wait_for_function("(t) => document.documentElement.dataset.theme === t", arg=want[1])
            self.assertEqual(self.page.evaluate(STATE), want)

    def test_a_named_dark_theme_stays(self):
        self.assertEqual(self.open('data-k-theme="app" class="dark" data-theme="midnight"', "light"), [True, "midnight", "dark"])

    def test_without_it_the_system_decides(self):
        self.assertEqual(self.open("", "dark"), DARK)
        self.assertEqual(self.open('class="dark"', "light"), LIGHT)


if __name__ == "__main__":
    unittest.main()
