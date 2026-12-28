"""Pure tooltip state machine (web/js/base/tipstate.js): delay, cooldown, reset. Runs under node, no browser."""
import json
import subprocess
import unittest
from pathlib import Path

MOD = Path(__file__).resolve().parents[2] / "web/js/base/tipstate.js"


def run(body):
    code = f'import {{ createTipState }} from "{MOD.as_uri()}"; const t = createTipState(); console.log(JSON.stringify({body}));'
    out = subprocess.run(["node", "--input-type=module", "-e", code], capture_output=True, text=True, check=True)
    return json.loads(out.stdout)


class TipState(unittest.TestCase):
    def test_first_enter_waits_then_shows(self):
        self.assertEqual(run("[t.enter(0), t.state(0), t.ready(250), t.state(250)]"), ["wait", "hover", True, "visible"])

    def test_ready_only_from_hover(self):
        self.assertEqual(run("[t.ready(0), t.state(0)]"), [False, "hidden"])

    def test_leave_before_delay_cancels(self):
        self.assertEqual(run("[t.enter(0), t.leave(100), t.ready(250), t.state(250)]"), ["wait", "hidden", False, "hidden"])

    def test_enter_within_cooldown_is_instant(self):
        self.assertEqual(run("(() => { t.enter(0); t.ready(250); t.leave(300); return [t.state(300), t.enter(599), t.state(599)]; })()"), ["cooldown", "show", "visible"])

    def test_cooldown_expires(self):
        self.assertEqual(run("(() => { t.enter(0); t.ready(250); t.leave(300); return [t.state(599), t.state(600), t.enter(600)]; })()"), ["cooldown", "hidden", "wait"])

    def test_reset_clears_cooldown(self):
        self.assertEqual(run("(() => { t.enter(0); t.ready(250); t.leave(300); t.reset(310); return [t.state(310), t.enter(320)]; })()"), ["hidden", "wait"])

    def test_custom_timings(self):
        self.assertEqual(run("(() => { const u = createTipState({ cooldown: 50 }); u.enter(0); u.ready(1); u.leave(2); const inside = u.enter(51); u.leave(60); return [inside, u.enter(110), u.delay, createTipState({ delay: 80 }).delay]; })()"), ["show", "wait", 250, 80])
