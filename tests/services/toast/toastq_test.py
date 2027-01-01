"""Pure toast queue (web/js/base/toastq.js): limit, pause/resume, tick. Runs under node, no browser.

Run: cd tests && python3 -m unittest services.toast.toastq_test
"""
import json
import subprocess
import unittest
from pathlib import Path

MOD = Path(__file__).resolve().parents[3] / "web/js/base/toastq.js"


def run(body):
    code = f'import {{ createToastQueue }} from "{MOD.as_uri()}"; const q = createToastQueue({{ max: 3 }}); console.log(JSON.stringify({body}));'
    out = subprocess.run(["node", "--input-type=module", "-e", code], capture_output=True, text=True, check=True)
    return json.loads(out.stdout)


class ToastQueue(unittest.TestCase):
    def test_oldest_dropped_past_max(self):
        self.assertEqual(run("[q.push(1,0,0), q.push(2,0,0), q.push(3,0,0), q.push(4,0,0), q.ids()]"), [[], [], [], [1], [2, 3, 4]])

    def test_held_item_not_evicted(self):
        # hovered/focused 1 stays and the oldest unheld goes; a fresh toast is never the one dropped,
        # so the stack runs over max while held and trim() catches up on release
        self.assertEqual(run("(() => { q.push(1,0,0); q.push(2,0,0); q.push(3,0,0); q.pause(1,0); const a = q.push(4,0,0); q.pause(3,0); q.pause(4,0); const b = q.push(5,0,0); const over = q.ids(); q.resume(1,0); const c = q.trim(); return [a, b, over, c, q.ids()]; })()"), [[2], [], [1, 3, 4, 5], [1], [3, 4, 5]])

    def test_default_max_is_five(self):
        self.assertEqual(run("(() => { const q = createToastQueue(); for (let i = 1; i <= 7; i++) q.push(i, 0, 0); return q.ids(); })()"), [3, 4, 5, 6, 7])

    def test_tick_expires(self):
        self.assertEqual(run("(() => { q.push(1,100,0); q.push(2,300,0); return [q.tick(99), q.tick(100), q.tick(300), q.ids()]; })()"), [[], [1], [2], []])

    def test_pause_keeps_remaining(self):
        self.assertEqual(run("(() => { q.push(1,100,0); q.pause(1,40); const a = q.tick(1000); q.resume(1,1000); return [a, q.remaining(1,1000), q.tick(1059), q.tick(1060)]; })()"), [[], 60, [], [1]])

    def test_pause_nested_needs_matching_resumes(self):
        self.assertEqual(run("(() => { q.push(1,100,0); q.pause(1,10); q.pause(1,20); q.resume(1,30); const a = q.tick(500); q.resume(1,40); return [a, q.tick(129), q.tick(130)]; })()"), [[], [], [1]])

    def test_untimed_never_expires_and_next(self):
        self.assertEqual(run("(() => { q.push(1,0,0); const n = q.next(0); q.push(2,50,0); return [n, q.next(20), q.tick(1e9)]; })()"), [None, 30, [2]])

    def test_dismiss(self):
        self.assertEqual(run("(() => { q.push(1,10,0); return [q.dismiss(1), q.dismiss(1), q.tick(99)]; })()"), [True, False, []])

    def test_setmax_trims(self):
        self.assertEqual(run("(() => { q.push(1,0,0); q.push(2,0,0); q.push(3,0,0); return [q.setMax(1), q.ids()]; })()"), [[1, 2], [3]])


if __name__ == "__main__":
    unittest.main()
